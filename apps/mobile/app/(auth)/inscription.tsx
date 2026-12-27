import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { useController, useForm, useWatch } from 'react-hook-form';
import { Trans, useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { z } from 'zod';
import { EcranEmpile } from '@/components/metier/Ecran';
import { PuceLangue } from '@/components/metier/PuceLangue';
import { TitrePage } from '@/components/metier/TitrePage';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton } from '@/components/ui/Bouton';
import { ChampMotDePasse } from '@/components/ui/ChampMotDePasse';
import { CaseACocher, Interrupteur } from '@/components/ui/Controles';
import { Drapeau } from '@/components/ui/Drapeau';
import { Progression } from '@/components/ui/Etats';
import { JaugeMotDePasse } from '@/components/ui/JaugeMotDePasse';
import { Texte } from '@/components/ui/Texte';
import { EnvelopeSimpleIcon, GiftIcon, PhoneIcon, UserIcon, WarningCircleIcon } from '@/components/ui/icones';
import { ChampControle } from '@/features/ChampControle';
import { EtapeCodeEmail } from '@/features/auth/EtapeCodeEmail';
import { SelecteurPays } from '@/features/auth/SelecteurPays';
import { schemaCompte, schemaCoordonnees } from '@/features/auth/schemas';
import type { EtapeAttendue } from '@/features/auth/types';
import { useParametreNombre, usePays } from '@/features/configuration/useParametres';
import { useMessageChamp, useMessageErreur } from '@/hooks/useErreurs';
import { useRetourMateriel } from '@/hooks/useRetourMateriel';
import { api, lire } from '@/services/api/client';
import { ErreurApi } from '@/services/api/erreurs';
import { usePreferences } from '@/services/preferences';
import { ouvrirSession } from '@/services/session';
import { creerStyles, space, useTheme } from '@/theme';
import { evaluerMotDePasse } from '@/utils/motDePasse';

type Compte = z.infer<typeof schemaCompte>;
type Coordonnees = z.infer<typeof schemaCoordonnees>;

const ETAPES = ['compte', 'coordonnees', 'verification'] as const;
const COMPTE_VIDE: Compte = { prenom: '', nom: '', email: '', motDePasse: '', codeParrainage: '' };
const COORDONNEES_VIDES: Coordonnees = {
  pays: '',
  telephone: '',
  estNumeroWhatsapp: true,
  accepteConditions: false,
};

/** Champ refusé par l'API, à corriger à l'étape où il a été saisi. */
interface Refus {
  champ: string;
  message: string;
}

export default function EcranInscription() {
  const messageErreur = useMessageErreur();
  const langue = usePreferences((etat) => etat.langue);
  const [position, setPosition] = useState<(typeof ETAPES)[number]>('compte');
  const [compte, setCompte] = useState(COMPTE_VIDE);
  const [coordonnees, setCoordonnees] = useState(COORDONNEES_VIDES);
  const [refus, setRefus] = useState<Refus | null>(null);
  const [etape, setEtape] = useState<EtapeAttendue | null>(null);

  const creerCompte = async (valeurs: Coordonnees) => {
    setCoordonnees(valeurs);
    setRefus(null);
    const { codeParrainage, ...reste } = compte;
    try {
      const body = { ...reste, ...valeurs, langue, ...(codeParrainage ? { codeParrainage } : {}) };
      setEtape(await lire(api.POST('/v1/auth/inscription', { body })));
      setPosition('verification');
    } catch (erreur) {
      if (!(erreur instanceof ErreurApi)) throw erreur;
      const champs = Object.keys((erreur.details.champs ?? {}) as object);
      const duCompte =
        erreur.code === 'EMAIL_DEJA_UTILISE' ? 'email' : champs.find((champ) => champ in COMPTE_VIDE);
      const champ = duCompte ?? champs.find((nom) => nom in COORDONNEES_VIDES);
      if (!champ) throw erreur;
      setRefus({ champ, message: messageErreur(erreur) });
      if (duCompte) setPosition('compte');
    }
  };

  if (position === 'verification' && etape) {
    return (
      // Le compte existe déjà : revenir en arrière ne le modifierait pas, il suffit de se connecter.
      <CadreEtape position={position} surRetour={() => router.replace('/connexion')}>
        <EtapeCodeEmail
          etape={etape}
          surNouvelleEtape={setEtape}
          surCode={async (code) => {
            const body = { jetonEtape: etape.jetonEtape, code };
            const resultat = await lire(api.POST('/v1/auth/inscription/verification', { body }));
            if (resultat.etape === 'terminee') await ouvrirSession(resultat, true);
          }}
        />
      </CadreEtape>
    );
  }
  if (position === 'coordonnees') {
    return (
      <FormulaireCoordonnees
        valeurs={coordonnees}
        refus={refus}
        surRetour={(valeurs) => {
          setCoordonnees(valeurs);
          setPosition('compte');
        }}
        surEnvoi={creerCompte}
      />
    );
  }
  return (
    <FormulaireCompte
      valeurs={compte}
      refus={refus}
      surEnvoi={(valeurs) => {
        setCompte(valeurs);
        setRefus(null);
        setPosition('coordonnees');
      }}
    />
  );
}

interface PropsCadre {
  position: (typeof ETAPES)[number];
  surRetour?: () => void;
  pied?: ReactNode;
  children: ReactNode;
}

function CadreEtape({ position, surRetour, pied, children }: PropsCadre) {
  const { t } = useTranslation();
  const etape = ETAPES.indexOf(position) + 1;
  return (
    // La clé remet la page en haut à chaque étape.
    <EcranEmpile key={position} surRetour={surRetour} fin={<PuceLangue />} pied={pied}>
      <Progression
        etape={etape}
        total={ETAPES.length}
        libelle={t('authentification.inscription.etape', { etape, total: ETAPES.length })}
        nomEtape={t(`authentification.inscription.etapes.${position}`)}
      />
      {children}
    </EcranEmpile>
  );
}

interface PropsCompte {
  valeurs: Compte;
  refus: Refus | null;
  surEnvoi: (valeurs: Compte) => void;
}

function FormulaireCompte({ valeurs, refus, surEnvoi }: PropsCompte) {
  const { t } = useTranslation();
  const longueurMinimale = useParametreNombre('motDePasse.longueurMinimaleClient');
  const { control, handleSubmit, setError, setFocus, getFieldState, formState } = useForm({
    resolver: zodResolver(schemaCompte),
    defaultValues: valeurs,
    mode: 'onTouched',
  });
  const motDePasse = useWatch({ control, name: 'motDePasse' });

  const envoyer = handleSubmit((saisies) => {
    if (evaluerMotDePasse(saisies.motDePasse, longueurMinimale ?? 1).estAccepte) surEnvoi(saisies);
    else setError('motDePasse', { message: 'motDePasseFaible' }, { shouldFocus: true });
  });
  const refusDe = (champ: keyof Compte) =>
    refus?.champ === champ && !getFieldState(champ, formState).isDirty ? refus.message : undefined;

  return (
    <CadreEtape
      position="compte"
      surRetour={() => (router.canGoBack() ? router.back() : router.replace('/connexion'))}
      pied={<Bouton libelle={t('commun.continuer')} onPress={() => void envoyer()} />}
    >
      <TitrePage
        titre={t('authentification.inscription.compte.titre')}
        texte={t('authentification.inscription.compte.texte')}
      />
      <ChampControle
        control={control}
        name="prenom"
        libelle={t('authentification.inscription.prenom')}
        icone={UserIcon}
        autoComplete="given-name"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => setFocus('nom')}
        erreur={refusDe('prenom')}
      />
      <ChampControle
        control={control}
        name="nom"
        libelle={t('authentification.inscription.nom')}
        icone={UserIcon}
        autoComplete="family-name"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => setFocus('email')}
        erreur={refusDe('nom')}
      />
      <ChampControle
        control={control}
        name="email"
        avecCoche
        libelle={t('authentification.email')}
        icone={EnvelopeSimpleIcon}
        placeholder={t('authentification.emailExemple')}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => setFocus('motDePasse')}
        erreur={refusDe('email')}
      />
      <ChampControle
        control={control}
        name="motDePasse"
        composant={ChampMotDePasse}
        libelle={t('motDePasse.libelle')}
        autoComplete="new-password"
        textContentType="newPassword"
        erreur={refusDe('motDePasse')}
      />
      <JaugeMotDePasse valeur={motDePasse} longueurMinimale={longueurMinimale} />
      <ChampControle
        control={control}
        name="codeParrainage"
        libelle={t('authentification.inscription.codeParrainage')}
        icone={GiftIcon}
        placeholder={t('authentification.inscription.exempleParrainage')}
        autoCapitalize="characters"
        autoCorrect={false}
        erreur={refusDe('codeParrainage')}
      />
    </CadreEtape>
  );
}

interface PropsCoordonnees {
  valeurs: Coordonnees;
  refus: Refus | null;
  surRetour: (valeurs: Coordonnees) => void;
  surEnvoi: (valeurs: Coordonnees) => Promise<void>;
}

function FormulaireCoordonnees({ valeurs, refus, surRetour, surEnvoi }: PropsCoordonnees) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { couleurs } = useTheme();
  const messageErreur = useMessageErreur();
  const messageChamp = useMessageChamp();
  const lecturePays = usePays();
  const [erreur, setErreur] = useState<string>();
  const { control, handleSubmit, getValues, getFieldState, formState } = useForm({
    resolver: zodResolver(schemaCoordonnees),
    defaultValues: valeurs,
    mode: 'onTouched',
  });
  const pays = useController({ control, name: 'pays' });
  const whatsapp = useController({ control, name: 'estNumeroWhatsapp' });
  const conditions = useController({ control, name: 'accepteConditions' });
  const choisi = lecturePays.data?.find(({ codeIso2 }) => codeIso2 === pays.field.value);
  const refusDe = (champ: keyof Coordonnees) =>
    refus?.champ === champ && !getFieldState(champ, formState).isDirty ? refus.message : undefined;

  const envoyer = handleSubmit(async (saisies) => {
    setErreur(undefined);
    try {
      await surEnvoi(saisies);
    } catch (e) {
      setErreur(messageErreur(e));
    }
  });
  const revenir = () => surRetour(getValues());
  useRetourMateriel(revenir);
  const erreurConditions = messageChamp(conditions.fieldState.error?.message);

  return (
    <CadreEtape
      position="coordonnees"
      surRetour={revenir}
      pied={
        <Bouton
          libelle={t('authentification.inscription.recevoirCode')}
          chargement={formState.isSubmitting}
          onPress={() => void envoyer()}
        />
      }
    >
      <TitrePage
        titre={t('authentification.inscription.coordonnees.titre')}
        texte={t('authentification.inscription.coordonnees.texte')}
      />
      {erreur && <Bandeau ton="erreur" texte={erreur} />}
      {lecturePays.error && (
        <Bandeau
          ton="erreur"
          texte={messageErreur(lecturePays.error)}
          action={
            <Bouton libelle={t('commun.reessayer')} variante="contour" onPress={() => void lecturePays.refetch()} />
          }
        />
      )}
      <SelecteurPays
        pays={lecturePays.data ?? []}
        valeur={pays.field.value}
        surChangement={pays.field.onChange}
        erreur={messageChamp(pays.fieldState.error?.message) ?? refusDe('pays')}
      />
      <ChampControle
        control={control}
        name="telephone"
        libelle={t('authentification.inscription.telephone')}
        icone={PhoneIcon}
        avant={
          choisi && (
            <View style={styles.indicatif}>
              <Drapeau code={choisi.codeIso2} />
              <Texte variante="subtitle">{choisi.indicatifTelephonique}</Texte>
              <View style={styles.trait} />
            </View>
          )
        }
        keyboardType="phone-pad"
        autoComplete="tel-national"
        textContentType="telephoneNumber"
        erreur={refusDe('telephone')}
      />
      <Interrupteur
        libelle={t('authentification.inscription.whatsapp')}
        detail={t('authentification.inscription.whatsappDetail')}
        valeur={whatsapp.field.value}
        surChangement={whatsapp.field.onChange}
      />
      <View>
        <CaseACocher
          libelle={t('authentification.inscription.conditionsLibelle')}
          valeur={conditions.field.value}
          surChangement={conditions.field.onChange}
        >
          <Trans
            i18nKey="authentification.inscription.conditions"
            components={{ fort: <Texte variante="bodySmall" style={{ fontFamily: 'Figtree_700Bold' }} /> }}
          />
        </CaseACocher>
        {erreurConditions && (
          <View style={styles.message} accessibilityLiveRegion="polite">
            <WarningCircleIcon size={16} color={couleurs.danger} weight="fill" />
            <Texte variante="caption" couleur="danger">
              {erreurConditions}
            </Texte>
          </View>
        )}
      </View>
    </CadreEtape>
  );
}

const useStyles = creerStyles(({ couleurs }) => ({
  indicatif: { flexDirection: 'row', alignItems: 'center', gap: space[1] },
  trait: { width: 1, height: 22, marginLeft: space[0], backgroundColor: couleurs.border },
  message: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: space[0] },
}));
