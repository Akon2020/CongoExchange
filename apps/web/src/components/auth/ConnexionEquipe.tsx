'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { EnvelopeSimpleIcon, LockKeyIcon } from '@phosphor-icons/react/ssr';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton } from '@/components/ui/Bouton';
import { Champ } from '@/components/ui/Champ';
import { ChampMotDePasse } from '@/components/ui/ChampMotDePasse';
import { Etiquette } from '@/components/ui/Etiquette';
import { cle, useMessageChamp, useMessageErreur } from '@/hooks/useErreurs';
import { api, lire } from '@/lib/api/navigateur';
import { CadreAuth } from './CadreAuth';
import { LienTexte, NoteAuth, TitreAuth } from './elements';
import { SuiteConnexionEquipe, type ResultatEquipe } from './SuiteConnexionEquipe';

const schema = z.object({
  email: z.string().trim().pipe(z.email(cle('email'))),
  motDePasse: z.string().min(1, cle('requis')),
});

export function ConnexionEquipe() {
  const t = useTranslations('admin.acces');
  const auth = useTranslations('authentification');
  const commun = useTranslations('commun');
  const motDePasse = useTranslations('motDePasse');
  const messageErreur = useMessageErreur();
  const messageChamp = useMessageChamp();
  const [resultat, setResultat] = useState<ResultatEquipe | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: { email: '', motDePasse: '' } });

  const envoyer = handleSubmit(async (body) => {
    try {
      setResultat(await lire(api.equipe.POST('/v1/equipe/auth/connexion', { body })));
    } catch (erreur) {
      setError('root', { message: messageErreur(erreur) });
    }
  });

  return (
    <CadreAuth panneau={{ titre: t('panneauTitre'), texte: t('panneauTexte'), avecExemple: false }}>
      {resultat && resultat.etape !== 'terminee' ? (
        <SuiteConnexionEquipe initial={resultat} />
      ) : (
        <>
          <div className="mb-4">
            <Etiquette ton="primary" icone={LockKeyIcon}>
              {t('etiquette')}
            </Etiquette>
          </div>
          <TitreAuth titre={t('titre')} texte={t('texte')} />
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
              erreur={messageChamp(errors.motDePasse)}
            />
            <LienTexte href="/admin/mot-de-passe-oublie" className="my-1 ml-auto text-body-small">
              {auth('connexion.motDePasseOublie')}
            </LienTexte>
            <Bouton type="submit" chargement={isSubmitting}>
              {commun('continuer')}
            </Bouton>
          </form>
          <NoteAuth>{t('note')}</NoteAuth>
        </>
      )}
    </CadreAuth>
  );
}
