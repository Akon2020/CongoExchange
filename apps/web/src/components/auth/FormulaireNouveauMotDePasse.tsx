'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo, type ReactNode } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useTranslations } from 'next-intl';
import { z } from 'zod';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton } from '@/components/ui/Bouton';
import { ChampMotDePasse } from '@/components/ui/ChampMotDePasse';
import type { Espace } from '@/config/espaces';
import { useParametreNombre } from '@/hooks/useDonnees';
import { cle, useMessageChamp, useMessageErreur } from '@/hooks/useErreurs';
import { evaluerMotDePasse, type RegleMotDePasse } from '@/lib/motDePasse';
import { CriteresMotDePasse } from './CriteresMotDePasse';

const creerSchema = (regle: RegleMotDePasse) =>
  z
    .object({
      motDePasse: z.string().refine((v) => evaluerMotDePasse(v, regle).estAccepte, cle('motDePasseFaible')),
      confirmation: z.string(),
    })
    .refine(({ motDePasse, confirmation }) => motDePasse === confirmation, {
      path: ['confirmation'],
      message: cle('motDePasseDifferent'),
    });

interface Props {
  espace: Espace;
  /** Lié au champ pour que le navigateur enregistre le bon identifiant. */
  email?: string;
  libelleEnvoi: string;
  libelleChamp?: string;
  surEnvoi: (motDePasse: string) => Promise<unknown>;
  avant?: ReactNode;
  apres?: ReactNode;
}

export function FormulaireNouveauMotDePasse({
  espace,
  email,
  libelleEnvoi,
  libelleChamp,
  surEnvoi,
  avant,
  apres,
}: Props) {
  const t = useTranslations('motDePasse');
  const messageErreur = useMessageErreur();
  const messageChamp = useMessageChamp();
  const longueurMinimale = useParametreNombre(
    espace === 'client' ? 'motDePasse.longueurMinimaleClient' : 'motDePasse.longueurMinimaleEquipe',
  );
  const regle = useMemo(
    // Sans réponse de l'API, sa réponse à l'envoi fera foi.
    () => ({ longueurMinimale: longueurMinimale ?? 1, specialObligatoire: espace === 'equipe' }),
    [longueurMinimale, espace],
  );
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(useMemo(() => creerSchema(regle), [regle])),
    defaultValues: { motDePasse: '', confirmation: '' },
  });
  const valeur = useWatch({ control, name: 'motDePasse' });

  const envoyer = handleSubmit(async ({ motDePasse }) => {
    try {
      await surEnvoi(motDePasse);
    } catch (erreur) {
      setError('root', { message: messageErreur(erreur) });
    }
  });

  return (
    <form onSubmit={(e) => void envoyer(e)} noValidate className="flex flex-col gap-4">
      {avant}
      {errors.root?.message && <Bandeau ton="erreur">{errors.root.message}</Bandeau>}
      {email && <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />}
      <ChampMotDePasse
        {...register('motDePasse')}
        libelle={libelleChamp ?? t('libelle')}
        autoComplete="new-password"
        erreur={messageChamp(errors.motDePasse)}
      />
      {longueurMinimale !== undefined && <CriteresMotDePasse valeur={valeur} regle={regle} />}
      <ChampMotDePasse
        {...register('confirmation')}
        libelle={t('confirmer')}
        placeholder={t('confirmerExemple')}
        autoComplete="new-password"
        erreur={messageChamp(errors.confirmation)}
      />
      <Bouton type="submit" chargement={isSubmitting} className="mt-2">
        {libelleEnvoi}
      </Bouton>
      {apres}
    </form>
  );
}
