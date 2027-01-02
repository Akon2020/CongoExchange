import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton } from '@/components/ui/Bouton';
import { Champ } from '@/components/ui/Champ';
import { Drapeau } from '@/components/ui/Drapeau';
import { Feuille } from '@/components/ui/Feuille';
import { LienTexte } from '@/components/ui/LienTexte';
import { PastilleOperateur } from '@/components/ui/PastilleOperateur';
import { Pression } from '@/components/ui/Pression';
import { SaisieCode } from '@/components/ui/SaisieCode';
import { Texte } from '@/components/ui/Texte';
import { champRefuse } from '@/features/echanger/cotation';
import { useCompteARebours } from '@/hooks/useCompteARebours';
import { useMessageErreur } from '@/hooks/useErreurs';
import { creerStyles, radius, space } from '@/theme';
import { formaterDuree } from '@/utils/format';
import {
  servicesMobileMoney,
  useActionComptes,
  useComptesMobileMoney,
  usePaysDuCompte,
  type CompteMobileMoney,
} from './requetes';

interface Props {
  ouverte: boolean;
  surFermeture: () => void;
  /** Opérateur proposé d'abord. */
  operateur?: string;
  /** Compte dont le numéro change : le nouveau prend sa place. */
  remplace?: CompteMobileMoney;
  surAjout?: (compte: CompteMobileMoney) => void;
}

/** Ajoute un numéro Mobile Money, confirmé par un code. */
export function AjoutCompte({ ouverte, surFermeture, remplace, ...props }: Props) {
  const { t } = useTranslation();
  return (
    <Feuille
      ouverte={ouverte}
      surFermeture={surFermeture}
      titre={t(remplace ? 'mobileMoney.changer' : 'mobileMoney.ajouter')}
      hauteur="85%"
    >
      {/* Monté à l'ouverture : une saisie abandonnée ne revient pas. */}
      {ouverte && <Formulaire {...props} remplace={remplace} surFermeture={surFermeture} />}
    </Feuille>
  );
}

function Formulaire({ operateur: propose, remplace, surAjout, surFermeture }: Omit<Props, 'ouverte'>) {
  const styles = useStyles();
  const { t } = useTranslation();
  const messageErreur = useMessageErreur();
  const pays = usePaysDuCompte();
  const { data: comptes = [] } = useComptesMobileMoney();
  const operateurs = pays?.operateurs ?? [];
  const [choix, setChoix] = useState(propose ?? remplace?.operateur.code);
  const [numero, setNumero] = useState('');
  const [code, setCode] = useState('');
  const { restant, relancer } = useCompteARebours(0);
  const operateur = operateurs.find((o) => o.code === choix) ?? operateurs[0];
  const saisie = { operateur: operateur?.code ?? '', numero };

  const ajout = useActionComptes(async () => {
    const liste = await servicesMobileMoney.ajouter({ ...saisie, code });
    const nouveau = liste.donnees.find((a) => !comptes.some((b) => b.idCompteMobileMoney === a.idCompteMobileMoney));
    if (nouveau) surAjout?.(nouveau);
    if (!remplace || !nouveau) return liste;
    if (remplace.estParDefaut) await servicesMobileMoney.choisirParDefaut(nouveau.idCompteMobileMoney);
    return servicesMobileMoney.retirer(remplace.idCompteMobileMoney);
  }, surFermeture);
  const demande = useMutation({
    mutationFn: () => servicesMobileMoney.demanderCode(saisie),
    onSuccess: ({ secondesAvantRenvoi }) => {
      setCode('');
      ajout.reset();
      relancer(secondesAvantRenvoi);
    },
  });

  if (!pays) return null;
  if (demande.data) {
    const erreur = ajout.error ?? demande.error;
    return (
      <View style={styles.formulaire}>
        <Texte variante="bodySmall" couleur="text2">
          <Trans
            i18nKey="mobileMoney.codeEnvoye"
            values={{ numero: demande.data.numero }}
            components={{ fort: <Texte variante="bodySmall" style={{ fontFamily: 'Figtree_600SemiBold' }} /> }}
          />
        </Texte>
        {erreur && <Bandeau ton="erreur" texte={messageErreur(erreur)} />}
        <SaisieCode
          libelle={t('mobileMoney.code')}
          valeur={code}
          surChangement={setCode}
          erreur={Boolean(erreur) && code === ''}
          desactive={ajout.isPending}
        />
        <View style={styles.liens}>
          <LienTexte
            libelle={
              restant > 0
                ? t('mobileMoney.renvoyerDans', { temps: formaterDuree(restant) })
                : t('mobileMoney.renvoyer')
            }
            desactive={restant > 0 || demande.isPending}
            onPress={() => demande.mutate()}
          />
          <LienTexte
            libelle={t('mobileMoney.modifierNumero')}
            onPress={() => {
              demande.reset();
              ajout.reset();
            }}
          />
        </View>
        <Bouton
          libelle={t('mobileMoney.confirmer')}
          chargement={ajout.isPending}
          disabled={code.length < 6}
          onPress={() => ajout.mutate(undefined, { onError: () => setCode('') })}
        />
      </View>
    );
  }

  const erreurNumero = champRefuse(demande.error, 'numero') ? t('mobileMoney.numeroInvalide') : undefined;
  return (
    <View style={styles.formulaire}>
      {remplace && <Champ libelle={t('mobileMoney.numeroActuel')} value={remplace.numeroMasque} desactive />}
      <View style={{ gap: space[1] }}>
        <Texte variante="label" couleur="text2">
          {t('mobileMoney.operateur')}
        </Texte>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          accessibilityRole="radiogroup"
          accessibilityLabel={t('mobileMoney.operateur')}
          contentContainerStyle={{ gap: space[1] }}
        >
          {operateurs.map(({ code: codeOperateur, nom, couleurMarque }) => {
            const actif = codeOperateur === operateur?.code;
            return (
              <Pression
                key={codeOperateur}
                accessibilityRole="radio"
                accessibilityLabel={nom}
                accessibilityState={{ checked: actif }}
                onPress={() => setChoix(codeOperateur)}
                style={[styles.operateur, actif && styles.operateurActif]}
              >
                <PastilleOperateur nom={nom} couleur={couleurMarque} taille={28} />
                <Texte variante="label" couleur={actif ? 'bg' : 'text2'}>
                  {nom}
                </Texte>
              </Pression>
            );
          })}
        </ScrollView>
        {operateurs.length === 0 && <Texte variante="bodySmall">{t('mobileMoney.aucunOperateur')}</Texte>}
      </View>
      <Champ
        libelle={t('mobileMoney.nouveauNumero')}
        avant={
          <View style={styles.indicatif}>
            <Drapeau code={pays.codeIso2} />
            <Texte variante="subtitle">{pays.indicatifTelephonique}</Texte>
          </View>
        }
        value={numero}
        onChangeText={setNumero}
        keyboardType="phone-pad"
        autoComplete="tel-national"
        maxLength={30}
        erreur={erreurNumero ?? (demande.error ? messageErreur(demande.error) : undefined)}
      />
      <Bandeau texte={t('mobileMoney.aVotreNom')} />
      <Bouton
        libelle={t('mobileMoney.recevoirCode')}
        chargement={demande.isPending}
        disabled={!operateur || numero.trim().length < 4}
        onPress={() => demande.mutate()}
      />
    </View>
  );
}

const useStyles = creerStyles(({ couleurs }) => ({
  formulaire: { gap: space[3] },
  liens: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: space[2] },
  operateur: {
    minHeight: 44,
    paddingLeft: space[1],
    paddingRight: space[3],
    borderRadius: radius.full,
    backgroundColor: couleurs.surface2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[1],
  },
  operateurActif: { backgroundColor: couleurs.text },
  indicatif: { flexDirection: 'row', alignItems: 'center', gap: space[1] },
}));
