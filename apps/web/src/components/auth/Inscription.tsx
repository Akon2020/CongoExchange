'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { EnvelopeSimpleIcon, GiftIcon, GlobeHemisphereWestIcon, UserIcon } from '@phosphor-icons/react/ssr';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton } from '@/components/ui/Bouton';
import { Champ, ChampSelection } from '@/components/ui/Champ';
import { Drapeau } from '@/components/ui/Drapeau';
import { Progression } from '@/components/ui/Etats';
import { useAllerA } from '@/hooks/useAdresse';
import { useNomPays, usePays } from '@/hooks/useDonnees';
import { cle, useMessageChamp, useMessageErreur } from '@/hooks/useErreurs';
import { ErreurApi } from '@/lib/api/erreurs';
import { api, lire } from '@/lib/api/navigateur';
import type { EtapeAttendue } from '@/lib/api/services';
import { CadreAuth } from './CadreAuth';
import { BoutonTexte, LienTexte, TitreAuth } from './elements';
import { EtapeCodeEmail } from './EtapeCodeEmail';
import { FormulaireNouveauMotDePasse } from './FormulaireNouveauMotDePasse';

const champNom = z
  .string()
  .trim()
  .min(1, cle('requis'))
  .max(80)
  .regex(/^[\p{L}\p{M}][\p{L}\p{M} .'’-]*$/u, cle('nom'));

const schema = z.object({
  prenom: champNom,
  nom: champNom,
  pays: z.string().min(1, cle('requis')),
  telephone: z
    .string()
    .trim()
    .min(1, cle('requis'))
    .regex(/^[+\d][\d\s().-]{3,29}$/, cle('telephone')),
  email: z.string().trim().pipe(z.email(cle('email'))),
  codeParrainage: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^([A-Z0-9-]{4,16})?$/, cle('codeParrainage')),
});

type Informations = z.infer<typeof schema>;

const VIDES: Informations = { prenom: '', nom: '', pays: '', telephone: '', email: '', codeParrainage: '' };
const ETAPES = ['informations', 'motDePasse', 'verification'] as const;

/** Champs à corriger à la première étape quand l'API refuse l'inscription. */
const CHAMPS_INFORMATIONS = new Set(Object.keys(VIDES));

type Refus = { champ: keyof Informations | 'root'; message: string };

export function Inscription() {
  const t = useTranslations('authentification');
  const langue = useLocale();
  const allerA = useAllerA();
  const messageErreur = useMessageErreur();
  const [position, setPosition] = useState<(typeof ETAPES)[number]>('informations');
  const [informations, setInformations] = useState(VIDES);
  const [refus, setRefus] = useState<Refus | null>(null);
  const [etape, setEtape] = useState<EtapeAttendue | null>(null);

  const creerCompte = async (motDePasse: string) => {
    const { codeParrainage, ...reste } = informations;
    try {
      setEtape(
        await lire(
          api.client.POST('/v1/auth/inscription', {
            body: {
              ...reste,
              ...(codeParrainage ? { codeParrainage } : {}),
              motDePasse,
              langue,
              estNumeroWhatsapp: false,
              accepteConditions: true,
            },
          }),
        ),
      );
      setPosition('verification');
    } catch (erreur) {
      if (!(erreur instanceof ErreurApi)) throw erreur;
      const champs = Object.keys((erreur.details.champs ?? {}) as object);
      const champ = erreur.code === 'EMAIL_DEJA_UTILISE' ? 'email' : champs.find((c) => CHAMPS_INFORMATIONS.has(c));
      if (!champ) throw erreur;
      setRefus({ champ: champ as keyof Informations, message: messageErreur(erreur) });
      setPosition('informations');
    }
  };
  const verifier = async (code: string) => {
    if (!etape) return;
    const body = { jetonEtape: etape.jetonEtape, code };
    await lire(api.client.POST('/v1/auth/inscription/verification', { body }));
    allerA('/tableau-de-bord');
  };

  const numero = ETAPES.indexOf(position) + 1;
  const panneau = position === 'verification' ? 'verification' : 'inscription';
  return (
    <CadreAuth panneau={{ titre: t(`panneau.${panneau}.titre`), texte: t(`panneau.${panneau}.texte`) }}>
      <div className="mb-7">
        <Progression
          etape={numero}
          total={ETAPES.length}
          libelle={t('inscription.etape', { etape: numero, total: ETAPES.length })}
          nomEtape={t(`inscription.etapes.${position}`)}
        />
      </div>
      {position === 'informations' && (
        <FormulaireInformations
          valeurs={informations}
          refus={refus}
          surEnvoi={(valeurs) => {
            setInformations(valeurs);
            setRefus(null);
            setPosition('motDePasse');
          }}
        />
      )}
      {position === 'motDePasse' && (
        <>
          <TitreAuth titre={t('inscription.titreMotDePasse')} texte={t('inscription.texteMotDePasse')} />
          <FormulaireNouveauMotDePasse
            espace="client"
            email={informations.email}
            libelleEnvoi={t('inscription.creer')}
            surEnvoi={creerCompte}
            apres={
              <BoutonTexte onClick={() => setPosition('informations')}>{t('inscription.retour')}</BoutonTexte>
            }
          />
        </>
      )}
      {position === 'verification' && etape && (
        <EtapeCodeEmail etape={etape} surNouvelleEtape={setEtape} surCode={verifier} />
      )}
    </CadreAuth>
  );
}

interface PropsInformations {
  valeurs: Informations;
  refus: Refus | null;
  surEnvoi: (valeurs: Informations) => void;
}

function FormulaireInformations({ valeurs, refus, surEnvoi }: PropsInformations) {
  const t = useTranslations('authentification.inscription');
  const auth = useTranslations('authentification');
  const commun = useTranslations('commun');
  const messageChamp = useMessageChamp();
  const messageErreur = useMessageErreur();
  const nomPays = useNomPays();
  const pays = usePays();
  const {
    register,
    control,
    handleSubmit,
    getFieldState,
    formState,
    formState: { errors },
  } = useForm({ resolver: zodResolver(schema), defaultValues: valeurs, mode: 'onTouched' });
  const code = useWatch({ control, name: 'pays' });
  const choisi = pays.data?.find(({ codeIso2 }) => codeIso2 === code);
  const email = getFieldState('email', formState);

  const erreurDe = (champ: keyof Informations) =>
    messageChamp(errors[champ]) ??
    (refus?.champ === champ && !getFieldState(champ, formState).isDirty ? refus.message : undefined);

  return (
    <>
      <TitreAuth titre={t('titre')} texte={t('texte')} />
      <form onSubmit={(e) => void handleSubmit(surEnvoi)(e)} noValidate className="flex flex-col gap-4">
        {pays.error && <Bandeau ton="erreur">{messageErreur(pays.error)}</Bandeau>}
        <div className="grid gap-4 tablette:grid-cols-2">
          <Champ
            {...register('prenom')}
            libelle={t('prenom')}
            icone={UserIcon}
            autoComplete="given-name"
            erreur={erreurDe('prenom')}
          />
          <Champ
            {...register('nom')}
            libelle={t('nom')}
            autoComplete="family-name"
            erreur={erreurDe('nom')}
          />
        </div>
        <ChampSelection
          // La liste arrive après le formulaire : la clé réapplique la valeur choisie avant un retour.
          key={pays.data ? 'pays' : 'attente'}
          {...register('pays')}
          libelle={t('pays')}
          autoComplete="country"
          {...(choisi ? { avant: <Drapeau code={choisi.codeIso2} /> } : { icone: GlobeHemisphereWestIcon })}
          erreur={erreurDe('pays')}
        >
          <option value="">{t('choisirPays')}</option>
          {pays.data?.map((p) => (
            <option key={p.codeIso2} value={p.codeIso2} disabled={!p.inscriptionsOuvertes}>
              {nomPays(p)}
            </option>
          ))}
        </ChampSelection>
        <Champ
          {...register('telephone')}
          type="tel"
          inputMode="tel"
          autoComplete="tel-national"
          libelle={t('telephone')}
          avant={
            choisi && (
              <span className="flex items-center gap-2 border-r pr-3 text-body font-semibold">
                <Drapeau code={choisi.codeIso2} />
                {choisi.indicatifTelephonique}
              </span>
            )
          }
          aide={t('aideTelephone')}
          erreur={erreurDe('telephone')}
        />
        <Champ
          {...register('email')}
          type="email"
          autoComplete="email"
          libelle={auth('email')}
          icone={EnvelopeSimpleIcon}
          placeholder={auth('emailExemple')}
          valide={email.isTouched && !email.invalid && !erreurDe('email')}
          erreur={erreurDe('email')}
        />
        <Champ
          {...register('codeParrainage')}
          libelle={t('codeParrainage')}
          icone={GiftIcon}
          placeholder={t('exempleParrainage')}
          autoComplete="off"
          autoCapitalize="characters"
          erreur={erreurDe('codeParrainage')}
        />
        <Bouton type="submit" className="mt-2">
          {commun('continuer')}
        </Bouton>
      </form>
      <p className="mt-4 text-center text-caption text-text-3">
        {t.rich('conditions', {
          conditions: (texte) => <LienTexte href="/legal/conditions-generales">{texte}</LienTexte>,
          confidentialite: (texte) => (
            <LienTexte href="/legal/politique-de-confidentialite">{texte}</LienTexte>
          ),
        })}
      </p>
      <p className="mt-6 text-center text-body-small text-text-2">
        {t.rich('dejaCompte', { lien: (texte) => <LienTexte href="/connexion">{texte}</LienTexte> })}
      </p>
    </>
  );
}
