import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { SqueletteLignes } from '@/components/metier/Chargement';
import { EcranEmpile } from '@/components/metier/Ecran';
import { Lecture } from '@/components/metier/Lecture';
import { Bouton } from '@/components/ui/Bouton';
import { Carte, LigneListe, PastilleIcone } from '@/components/ui/Carte';
import { Radio } from '@/components/ui/Controles';
import { Progression } from '@/components/ui/Etats';
import { Pression } from '@/components/ui/Pression';
import { Texte } from '@/components/ui/Texte';
import { CameraIcon, IdentificationCardIcon, LockSimpleIcon, ShieldCheckIcon, TimerIcon } from '@/components/ui/icones';
import { SelecteurPays } from '@/features/auth/SelecteurPays';
import type { Pays } from '@/features/auth/types';
import { useCompte } from '@/features/compte/useCompte';
import { useParametreNombre, usePays } from '@/features/configuration/useParametres';
import { useMessageErreur } from '@/hooks/useErreurs';
import { useRetourMateriel } from '@/hooks/useRetourMateriel';
import { api, lire } from '@/services/api/client';
import { ErreurApi } from '@/services/api/erreurs';
import { useEnLigne } from '@/services/reseau';
import { creerStyles, radius, space, useTheme } from '@/theme';
import { PriseDeVue } from './PriseDeVue';
import { CLE_IDENTITE, envoyerPhoto } from './requetes';
import { LISTE_PIECES, PIECES, type Face, type Piece } from './textes';

/** Présentation, choix du document, puis une photo par face. */
export function DemandeIdentite({ estRenvoi }: { estRenvoi: boolean }) {
  const [commencee, setCommencee] = useState(estRenvoi);
  const pays = usePays();
  const compte = useCompte();
  const { t } = useTranslation();
  if (!commencee) return <Introduction surDebut={() => setCommencee(true)} />;
  const requete = {
    data: pays.data && compte.data && { pays: pays.data, codePays: compte.data.pays.codeIso2 },
    error: pays.error ?? compte.error,
    refetch: () => Promise.all([pays.refetch(), compte.refetch()]),
  };
  if (!requete.data) {
    return (
      <EcranEmpile titre={t('profil.identite.titre')}>
        <Lecture requete={requete} attente={<SqueletteLignes nombre={4} />}>
          {() => null}
        </Lecture>
      </EcranEmpile>
    );
  }
  return <Parcours {...requete.data} surRetour={estRenvoi ? undefined : () => setCommencee(false)} />;
}

function Introduction({ surDebut }: { surDebut: () => void }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { couleurs } = useTheme();
  const heures = useParametreNombre('kyc.delaiCibleHeures');
  return (
    <EcranEmpile
      titre={t('profil.identite.titre')}
      fermeture
      pied={<Bouton libelle={t('profil.identite.commencer')} onPress={surDebut} />}
    >
      <View style={styles.haut}>
        <View style={styles.disque}>
          <ShieldCheckIcon size={40} color={couleurs.primaryText} weight="fill" />
        </View>
        <Texte variante="h1" centre accessibilityRole="header">
          {t('profil.identite.invitation')}
        </Texte>
        <Texte couleur="text2" centre>
          {t('profil.identite.introduction')}
        </Texte>
      </View>
      <Carte style={{ paddingVertical: space[1] }}>
        <LigneListe
          derniere
          visuel={<PastilleIcone icone={IdentificationCardIcon} ton="marque" />}
          titre={t('profil.identite.besoins.piece')}
          detail={t('profil.identite.besoins.pieceTexte')}
        />
        <LigneListe
          derniere
          visuel={<PastilleIcone icone={CameraIcon} ton="marque" />}
          titre={t('profil.identite.besoins.selfie')}
          detail={t('profil.identite.besoins.selfieTexte')}
        />
        <LigneListe
          derniere
          visuel={<PastilleIcone icone={TimerIcon} ton="marque" />}
          titre={t('profil.identite.besoins.verification')}
          detail={heures === undefined ? undefined : t('profil.identite.besoins.verificationTexte', { heures })}
        />
      </Carte>
      <View style={styles.confidentialite}>
        <LockSimpleIcon size={16} color={couleurs.text2} />
        <Texte variante="caption" couleur="text2" style={{ flexShrink: 1 }}>
          {t('profil.identite.confidentialite')}
        </Texte>
      </View>
    </EcranEmpile>
  );
}

interface PropsParcours {
  pays: Pays[];
  codePays: string;
  surRetour?: () => void;
}

function Parcours({ pays, codePays: paysDuCompte, surRetour }: PropsParcours) {
  const { t } = useTranslation();
  const enLigne = useEnLigne();
  const messageErreur = useMessageErreur();
  const requetes = useQueryClient();
  const [codePays, setCodePays] = useState(paysDuCompte);
  const [piece, setPiece] = useState<Piece>('carteElecteur');
  /** Rang de la photo à prendre, ou `null` pendant le choix du document. */
  const [rang, setRang] = useState<number | null>(null);
  const [recues, setRecues] = useState<Partial<Record<Face, string>>>({});
  const faces: readonly Face[] = PIECES[piece].faces;
  const face = rang === null ? undefined : faces[rang];

  const envoi = useMutation({
    mutationFn: async ({ face: envoyee, adresse }: { face: Face; adresse: string }) => {
      // Après un échec de la demande, la photo déjà reçue n'est pas renvoyée.
      const fichiers = { ...recues, [envoyee]: recues[envoyee] ?? (await envoyerPhoto(envoyee, adresse)) };
      setRecues(fichiers);
      if (envoyee !== faces.at(-1)) return null;
      return lire(api.POST('/v1/identite/demandes', { body: { typeDocument: piece, codePays, fichiers } }));
    },
    onSuccess: (identite) => {
      if (identite) requetes.setQueryData(CLE_IDENTITE, identite);
      else setRang((avant) => (avant ?? 0) + 1);
    },
    onError: (erreur) => {
      // La demande est partie, mais sa réponse s'est perdue : l'écran montre son suivi.
      if (erreur instanceof ErreurApi && erreur.code === 'VERIFICATION_EN_COURS') {
        void requetes.invalidateQueries({ queryKey: CLE_IDENTITE });
      }
    },
  });
  const quitterPhotos = () => {
    envoi.reset();
    setRecues({});
    setRang(null);
  };
  useRetourMateriel(rang === null ? surRetour : envoi.isPending ? () => undefined : quitterPhotos);

  if (face) {
    return (
      <PriseDeVue
        key={face}
        piece={piece}
        face={face}
        envoi={{ enCours: envoi.isPending, erreur: envoi.error ? messageErreur(envoi.error) : undefined }}
        surPhoto={(adresse) => envoi.mutate({ face, adresse })}
        surReprise={() => {
          envoi.reset();
          setRecues((avant) => ({ ...avant, [face]: undefined }));
        }}
        surFermeture={quitterPhotos}
      />
    );
  }
  return (
    <EcranEmpile
      titre={t('profil.identite.titre')}
      surRetour={surRetour}
      pied={<Bouton libelle={t('commun.continuer')} disabled={!enLigne} onPress={() => setRang(0)} />}
    >
      <Progression
        etape={1}
        total={3}
        libelle={t('authentification.inscription.etape', { etape: 1, total: 3 })}
        nomEtape={t('profil.identite.document')}
      />
      <Texte variante="h2" accessibilityRole="header">
        {t('profil.identite.choix')}
      </Texte>
      <SelecteurPays
        pays={pays}
        libelle={t('profil.identite.pays')}
        tousOuverts
        valeur={codePays}
        surChangement={setCodePays}
      />
      <View accessibilityRole="radiogroup" accessibilityLabel={t('profil.identite.choix')} style={{ gap: space[2] }}>
        {LISTE_PIECES.map((nom) => (
          <ChoixPiece key={nom} piece={nom} choisie={nom === piece} surChoix={() => setPiece(nom)} />
        ))}
      </View>
    </EcranEmpile>
  );
}

function ChoixPiece({ piece, choisie, surChoix }: { piece: Piece; choisie: boolean; surChoix: () => void }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const titre = t(`profil.identite.pieces.${piece}`);
  const detail = t(`profil.identite.photos.${piece === 'passeport' ? 'page' : 'rectoVerso'}`);
  return (
    <Pression
      accessibilityRole="radio"
      accessibilityLabel={`${titre}, ${detail}`}
      accessibilityState={{ checked: choisie }}
      onPress={surChoix}
    >
      <Carte style={[styles.piece, choisie && styles.choisie]}>
        <PastilleIcone icone={PIECES[piece].icone} />
        <View style={{ flex: 1 }}>
          <Texte variante="subtitle">{titre}</Texte>
          <Texte variante="caption" couleur="text2">
            {detail}
          </Texte>
        </View>
        <Radio actif={choisie} />
      </Carte>
    </Pression>
  );
}

const useStyles = creerStyles(({ couleurs }) => ({
  haut: { alignItems: 'center', gap: space[2], paddingTop: space[2], paddingBottom: space[0] },
  disque: {
    width: 86,
    height: 86,
    marginBottom: space[0],
    borderRadius: radius.full,
    backgroundColor: couleurs.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confidentialite: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space[1] },
  piece: { flexDirection: 'row', alignItems: 'center', gap: space[2], borderWidth: 1.5, borderColor: couleurs.surface },
  choisie: { borderColor: couleurs.primary },
}));
