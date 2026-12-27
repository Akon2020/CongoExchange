'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { EnvelopeSimpleIcon } from '@phosphor-icons/react/ssr';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton } from '@/components/ui/Bouton';
import { Champ } from '@/components/ui/Champ';
import { ChampMotDePasse } from '@/components/ui/ChampMotDePasse';
import { lireSuite } from '@/config/espaces';
import { useAllerA } from '@/hooks/useAdresse';
import { useParametreNombre } from '@/hooks/useDonnees';
import { cle, useMessageChamp, useMessageErreur } from '@/hooks/useErreurs';
import { ErreurApi } from '@/lib/api/erreurs';
import { api, lire } from '@/lib/api/navigateur';
import type { EtapeAttendue } from '@/lib/api/services';
import { CadreAuth } from './CadreAuth';
import { LienTexte, NoteAuth, TitreAuth } from './elements';
import { EtapeCodeEmail } from './EtapeCodeEmail';
import { EtapeTotp } from './EtapeTotp';

const schema = z.object({
  email: z.string().trim().pipe(z.email(cle('email'))),
  motDePasse: z.string().min(1, cle('requis')),
});

type Resultat = EtapeAttendue | { etape: 'terminee' };

export function Connexion() {
  const t = useTranslations('authentification.panneau.verification');
  const allerA = useAllerA();
  const [etape, setEtape] = useState<EtapeAttendue | null>(null);

  const suivre = (resultat: Resultat) => {
    if (resultat.etape === 'terminee') allerA(lireSuite(window.location.search, 'client'));
    else setEtape(resultat);
  };
  const valider = async (jetonEtape: string, code: string) =>
    suivre(
      await lire(
        etape?.etape === 'verificationEmail'
          ? api.client.POST('/v1/auth/inscription/verification', { body: { jetonEtape, code } })
          : api.client.POST('/v1/auth/connexion/validation', { body: { jetonEtape, code } }),
      ),
    );

  if (!etape) {
    return (
      <CadreAuth>
        <FormulaireConnexion surResultat={suivre} />
      </CadreAuth>
    );
  }
  return (
    <CadreAuth panneau={{ titre: t('titre'), texte: t('texte') }}>
      {etape.etape === 'totp' ? (
        <EtapeTotp surCode={(code) => valider(etape.jetonEtape, code)} />
      ) : (
        <EtapeCodeEmail
          etape={etape}
          surNouvelleEtape={setEtape}
          surCode={(code) => valider(etape.jetonEtape, code)}
        />
      )}
    </CadreAuth>
  );
}

function FormulaireConnexion({ surResultat }: { surResultat: (resultat: Resultat) => void }) {
  const t = useTranslations('authentification');
  const commun = useTranslations('commun');
  const motDePasse = useTranslations('motDePasse');
  const messageErreur = useMessageErreur();
  const messageChamp = useMessageChamp();
  const minutes = useParametreNombre('sessions.inactiviteClientMinutes');
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: { email: '', motDePasse: '' } });

  const envoyer = handleSubmit(async (body) => {
    try {
      surResultat(await lire(api.client.POST('/v1/auth/connexion', { body })));
    } catch (erreur) {
      const refus = erreur instanceof ErreurApi && erreur.code === 'IDENTIFIANTS_INVALIDES';
      setError('root', { type: refus ? 'identifiants' : 'api', message: messageErreur(erreur) });
    }
  });
  const estRefuse = errors.root?.type === 'identifiants';

  return (
    <>
      <TitreAuth titre={t('connexion.titre')} texte={t('connexion.texte')} />
      <form onSubmit={(e) => void envoyer(e)} noValidate className="flex flex-col gap-4">
        {errors.root?.message && <Bandeau ton="erreur">{errors.root.message}</Bandeau>}
        <Champ
          {...register('email')}
          type="email"
          autoComplete="username"
          libelle={t('email')}
          icone={EnvelopeSimpleIcon}
          placeholder={t('emailExemple')}
          erreur={messageChamp(errors.email)}
        />
        <ChampMotDePasse
          {...register('motDePasse')}
          libelle={motDePasse('libelle')}
          autoComplete="current-password"
          erreur={messageChamp(errors.motDePasse) ?? (estRefuse ? t('connexion.verifiezMotDePasse') : undefined)}
        />
        <LienTexte href="/mot-de-passe-oublie" className="my-1 ml-auto text-body-small">
          {t('connexion.motDePasseOublie')}
        </LienTexte>
        <Bouton type="submit" chargement={isSubmitting}>
          {commun('seConnecter')}
        </Bouton>
      </form>
      <p className="mt-6 text-center text-body-small text-text-2">
        {t.rich('connexion.pasDeCompte', {
          lien: (texte) => <LienTexte href="/inscription">{texte}</LienTexte>,
        })}
      </p>
      <div className="min-h-10">{minutes && <NoteAuth>{t('connexion.garantie', { minutes })}</NoteAuth>}</div>
    </>
  );
}
