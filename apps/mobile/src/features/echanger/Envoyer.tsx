import { useMutation } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { EcranEtat } from '@/components/metier/EcranEtat';
import { useOperationsOuvertes } from '@/components/metier/operations';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton } from '@/components/ui/Bouton';
import { Carte } from '@/components/ui/Carte';
import { Champ } from '@/components/ui/Champ';
import { LienTexte } from '@/components/ui/LienTexte';
import { Pression } from '@/components/ui/Pression';
import { Texte } from '@/components/ui/Texte';
import { CaretRightIcon, HourglassMediumIcon, PaperPlaneTiltIcon, UserIcon } from '@/components/ui/icones';
import type { DetailOperation } from '@/features/operations/requetes';
import { useMessageErreur } from '@/hooks/useErreurs';
import { useRetourMateriel } from '@/hooks/useRetourMateriel';
import { usePreferences } from '@/services/preferences';
import { creerStyles, radius, size, space, useTheme } from '@/theme';
import { initiales } from '@/utils/format';
import { estSuperieur } from '@/utils/montants';
import { ChoixCrypto } from './ChoixCrypto';
import {
  attendu,
  champRefuse,
  concerneMontant,
  ecrireMontant,
  ecrirePourcentage,
  lireMontant,
  useErreurMontant,
  useTextesCotation,
} from './cotation';
import { AttenteCryptos, CarteMontant, EcranParcours, GrandMontant, Recapitulatif } from './elements';
import { PartsSolde } from './PartsSolde';
import {
  servicesOperation,
  useCotation,
  useCreationOperation,
  useDestinatairesRecents,
  type Destinataire,
} from './requetes';
import { useChoixCrypto } from './useChoixCrypto';

const ETAPES = ['destinataire', 'montant', 'confirmation'] as const;
/** Forme d'une adresse email. L'API dit si un compte l'utilise. */
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function Envoyer() {
  const { t } = useTranslation();
  const langue = usePreferences((etat) => etat.langue);
  const ouvertes = useOperationsOuvertes();
  const messageErreur = useMessageErreur();
  const ecrire = useTextesCotation();
  const erreurMontant = useErreurMontant();
  // Tout solde peut être envoyé à un autre client, même celui d'une crypto fermée à l'achat.
  const choix = useChoixCrypto(() => true);
  const { data: recents = [] } = useDestinatairesRecents();
  const [rang, setRang] = useState(0);
  const [email, setEmail] = useState('');
  const [destinataire, setDestinataire] = useState<Destinataire>();
  const [saisie, setSaisie] = useState('');
  const [message, setMessage] = useState('');
  const [terminee, setTerminee] = useState<DetailOperation>();

  const { crypto, solde } = choix;
  const symbole = crypto?.symbole ?? '';
  const possedees = choix.options.filter((option) => (choix.disponible(option.symbole) ?? '0') !== '0');
  const montant = lireMontant(saisie, langue);
  const cote = useCotation(crypto && montant.valeur ? { type: 'envoi', symbole, montant: montant.valeur } : null);
  const { cotation } = cote;
  const textes = ecrire(cotation);
  const depasse =
    solde !== undefined && montant.valeur !== null && estSuperieur(cotation?.montantTotal ?? montant.valeur, solde);
  const creation = useCreationOperation(setTerminee);
  const recherche = useMutation({ mutationFn: servicesOperation.chercherDestinataire });

  const erreur = erreurMontant(montant, depasse, cote.erreur, creation.error);
  const autreErreur = [cote.erreur, creation.error].find((e) => e && !concerneMontant(e));
  const reculer = rang > 0 && !creation.isPending ? () => setRang(rang - 1) : undefined;
  useRetourMateriel(rang > 0 && !terminee ? (reculer ?? (() => undefined)) : undefined);

  if (terminee && destinataire) return <EnvoiTermine operation={terminee} destinataire={destinataire} />;
  const titre = t('echanger.envoyer.titre');
  if (!crypto) return <AttenteCryptos choix={choix} titre={titre} />;

  const choisir = (trouve: Destinataire) => {
    setDestinataire(trouve);
    setEmail(trouve.email);
    creation.reset();
    setRang(1);
  };
  const chercher = () => {
    const adresse = email.trim();
    if (destinataire?.email === adresse) setRang(1);
    else recherche.mutate(adresse, { onSuccess: choisir });
  };
  const envoyer = () => {
    if (!cotation || !montant.valeur || !destinataire) return;
    creation.mutate({
      type: 'envoi',
      corps: {
        symbole,
        montantCrypto: montant.valeur,
        email: destinataire.email,
        message: message.trim() || undefined,
        attendu: attendu(cotation),
      },
    });
  };
  const nomEtape = ETAPES[rang] ?? 'destinataire';
  const etape = { numero: rang + 1, total: ETAPES.length, nom: t(`echange.etapes.${nomEtape}`) };
  const alerte = autreErreur && <Bandeau ton="erreur" texte={messageErreur(autreErreur)} />;
  const recapitulatif = (
    <Recapitulatif
      lignes={[
        {
          libelle: t('echange.envoyer.vousEnvoyez'),
          valeur: montant.valeur ? ecrireMontant(montant.valeur, symbole, langue) : undefined,
        },
        { libelle: t('echange.frais', { pourcentage: textes.pourcentage }), valeur: textes.frais },
        ...(nomEtape === 'confirmation' && message.trim()
          ? [{ libelle: t('operations.detail.message'), valeur: message.trim() }]
          : []),
        { libelle: t('echange.totalDebite'), valeur: textes.total, fort: true },
      ]}
    />
  );

  if (nomEtape === 'montant' && destinataire) {
    return (
      <EcranParcours
        titre={titre}
        etape={etape}
        surRetour={reculer}
        pied={
          <Bouton
            libelle={t('commun.continuer')}
            disabled={!cotation || depasse || solde === undefined}
            onPress={() => setRang(2)}
          />
        }
      >
        <LigneDestinataire destinataire={destinataire} surChangement={() => setRang(0)} />
        <View>
          <CarteMontant
            libelle={t('echange.envoyer.vousEnvoyez')}
            saisie={saisie}
            surSaisie={setSaisie}
            enErreur={erreur !== undefined}
            aide={solde && t('echange.disponible', { montant: ecrireMontant(solde, symbole, langue) })}
            unite={
              <ChoixCrypto
                libelle={t('echange.crypto')}
                options={possedees.includes(crypto) ? possedees : [crypto, ...possedees]}
                crypto={crypto}
                surChoix={choix.choisir}
              />
            }
          >
            {/* Les frais s'ajoutent au montant : la totalité du solde ne peut pas être envoyée. */}
            {solde && <PartsSolde sansMaximum solde={solde} decimales={crypto.decimales} surChoix={setSaisie} />}
          </CarteMontant>
        </View>
        {erreur && <Bandeau ton="erreur" texte={erreur} />}
        {alerte}
        <Champ
          libelle={t('echange.envoyer.message')}
          placeholder={t('echange.envoyer.messageExemple')}
          value={message}
          onChangeText={setMessage}
          maxLength={140}
        />
        {cotation && recapitulatif}
      </EcranParcours>
    );
  }

  if (nomEtape === 'confirmation' && destinataire) {
    return (
      <EcranParcours
        titre={titre}
        etape={etape}
        surRetour={reculer}
        pied={
          <Bouton
            libelle={
              textes.recu
                ? t('echange.envoyer.envoyerMontant', { montant: textes.recu })
                : t('echange.envoyer.confirmer')
            }
            chargement={creation.isPending}
            disabled={!cotation || depasse || solde === undefined || !ouvertes}
            onPress={envoyer}
          />
        }
      >
        <LigneDestinataire destinataire={destinataire} surChangement={() => setRang(0)} />
        <GrandMontant libelle={t('echange.envoyer.recevra', { nom: destinataire.nom })} montant={textes.recu} />
        {recapitulatif}
        <Bandeau texte={t('echange.envoyer.definitif')} />
        {erreur && <Bandeau ton="erreur" texte={erreur} />}
        {alerte}
      </EcranParcours>
    );
  }

  const erreurEmail =
    recherche.error &&
    (champRefuse(recherche.error, 'email') ? t('echange.envoyer.aSoi') : messageErreur(recherche.error));
  return (
    <EcranParcours
      titre={titre}
      etape={etape}
      pied={
        <Bouton
          libelle={t('commun.continuer')}
          chargement={recherche.isPending}
          disabled={!EMAIL.test(email.trim()) || !ouvertes}
          onPress={chercher}
        />
      }
    >
      <Champ
        libelle={t('echange.envoyer.destinataire')}
        icone={UserIcon}
        placeholder={t('echange.envoyer.emailExemple')}
        value={email}
        onChangeText={(texte) => {
          setEmail(texte);
          recherche.reset();
        }}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="off"
        maxLength={190}
        erreur={erreurEmail ?? undefined}
      />
      {recents.length > 0 && (
        <View>
          <Texte variante="h3" accessibilityRole="header">
            {t('echange.envoyer.recents')}
          </Texte>
          {recents.map((recent) => (
            <LigneRecente key={recent.email} destinataire={recent} onPress={() => choisir(recent)} />
          ))}
        </View>
      )}
    </EcranParcours>
  );
}

function Pastille({ nom }: { nom: string }) {
  const styles = useStyles();
  const [prenom = '', ...suite] = nom.replace('.', '').split(' ');
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.pastille}>
      <Texte variante="label" allowFontScaling={false}>
        {initiales(prenom, suite.join(' '))}
      </Texte>
    </View>
  );
}

function LigneRecente({ destinataire: { nom, email }, onPress }: { destinataire: Destinataire; onPress: () => void }) {
  const styles = useStyles();
  const { couleurs } = useTheme();
  return (
    <Pression accessibilityLabel={`${nom}, ${email}`} onPress={onPress} style={styles.ligne}>
      <Pastille nom={nom} />
      <View style={styles.textes}>
        <Texte variante="subtitle">{nom}</Texte>
        <Texte variante="caption" couleur="text2" numberOfLines={1}>
          {email}
        </Texte>
      </View>
      <CaretRightIcon size={18} color={couleurs.text3} />
    </Pression>
  );
}

/** Le nom trouvé par l'API : le client vérifie qu'il envoie à la bonne personne. */
function LigneDestinataire(props: { destinataire: Destinataire; surChangement: () => void }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { nom, email, estVerifie } = props.destinataire;
  return (
    <Carte style={styles.carte}>
      <Pastille nom={nom} />
      <View style={styles.textes}>
        <Texte variante="subtitle">{t(`echange.envoyer.${estVerifie ? 'compteVerifie' : 'compteTrouve'}`, { nom })}</Texte>
        <Texte variante="caption" couleur="text2" numberOfLines={1}>
          {email}
        </Texte>
      </View>
      <LienTexte libelle={t('echange.changer')} onPress={props.surChangement} />
    </Carte>
  );
}

function EnvoiTermine({ operation, destinataire }: { operation: DetailOperation; destinataire: Destinataire }) {
  const { t } = useTranslation();
  const langue = usePreferences((etat) => etat.langue);
  const ecrire = (valeur: string) => ecrireMontant(valeur, operation.symbole, langue);
  const estControle = operation.statut === 'enVerification';
  const valeurs = { nom: destinataire.nom, montant: ecrire(operation.montantCrypto) };
  return (
    <EcranEtat
      icone={estControle ? HourglassMediumIcon : PaperPlaneTiltIcon}
      ton={estControle ? 'information' : 'succes'}
      titre={t(`echange.envoyer.${estControle ? 'controle' : 'termine'}`)}
      texte={t(`echange.envoyer.${estControle ? 'controleTexte' : 'termineTexte'}`, valeurs)}
      carte={
        <Recapitulatif
          lignes={[
            { libelle: t('echange.envoyer.montantEnvoye'), valeur: valeurs.montant },
            {
              libelle: t('echange.frais', { pourcentage: ecrirePourcentage(operation.pourcentageFrais, langue) }),
              valeur: ecrire(operation.montantFrais),
            },
            { libelle: t('echange.totalDebite'), valeur: ecrire(operation.montantTotal), fort: true },
            { libelle: t('echange.reference'), valeur: operation.reference },
          ]}
        />
      }
    >
      <Bouton
        libelle={t('echange.declaree.suivre')}
        onPress={() =>
          router.replace({
            pathname: '/portefeuille/operation/[reference]',
            params: { reference: operation.reference },
          })
        }
      />
      <Bouton
        libelle={t('echange.retourAccueil')}
        variante="secondaire"
        onPress={() => router.dismissTo('/')}
      />
    </EcranEtat>
  );
}

const useStyles = creerStyles(({ couleurs }) => ({
  pastille: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    backgroundColor: couleurs.surface3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ligne: { minHeight: size.listRow, flexDirection: 'row', alignItems: 'center', gap: space[2] },
  carte: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  textes: { flex: 1 },
}));
