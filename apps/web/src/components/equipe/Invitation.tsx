'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { EnvelopeSimpleIcon, UserIcon } from '@phosphor-icons/react/ssr';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton } from '@/components/ui/Bouton';
import { Champ } from '@/components/ui/Champ';
import { Feuille } from '@/components/ui/Feuille';
import { cle, useMessageChamp, useMessageErreur } from '@/hooks/useErreurs';
import { api, lire } from '@/lib/api/navigateur';
import type { Roles } from '@/lib/api/services';
import { ChoixRole } from './ChoixRole';
import type { Annonce } from './PageEquipe';

const schema = z.object({
  nomComplet: z
    .string()
    .trim()
    .min(1, cle('requis'))
    .max(120)
    .regex(/^[\p{L}\p{M}][\p{L}\p{M} .'’-]*$/u, cle('nom')),
  email: z.string().trim().pipe(z.email(cle('email'))),
  codeRole: z.string({ error: cle('requis') }).min(1, cle('requis')),
});

interface PropsFormulaire {
  roles: Roles['roles'];
  surFermeture: () => void;
  surAnnonce: (annonce: Annonce) => void;
}

export function Invitation({ ouverte, ...props }: PropsFormulaire & { ouverte: boolean }) {
  const t = useTranslations('admin.equipe');
  return (
    <Feuille ouverte={ouverte} surFermeture={props.surFermeture} titre={t('titreInvitation')} large>
      {ouverte && <Formulaire {...props} />}
    </Feuille>
  );
}

function Formulaire({ roles, surFermeture, surAnnonce }: PropsFormulaire) {
  const t = useTranslations('admin.equipe');
  const acces = useTranslations('admin.acces');
  const commun = useTranslations('commun');
  const messageErreur = useMessageErreur();
  const messageChamp = useMessageChamp();
  const requetes = useQueryClient();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: { nomComplet: '', email: '', codeRole: '' } });

  const envoyer = handleSubmit(async (body) => {
    try {
      const { emailEnvoye } = await lire(api.equipe.POST('/v1/equipe/invitations', { body }));
      surAnnonce(
        emailEnvoye
          ? { ton: 'succes', texte: t('envoyee', { email: body.email }) }
          : { ton: 'attention', texte: t('emailEchoue') },
      );
      surFermeture();
      await requetes.invalidateQueries({ queryKey: ['equipe', 'invitations'] });
    } catch (erreur) {
      setError('root', { message: messageErreur(erreur) });
    }
  });

  return (
    <form onSubmit={(e) => void envoyer(e)} noValidate className="flex flex-col gap-4">
      {errors.root?.message && <Bandeau ton="erreur">{errors.root.message}</Bandeau>}
      <div className="grid gap-4 tablette:grid-cols-2">
        <Champ
          {...register('nomComplet')}
          libelle={t('nomComplet')}
          icone={UserIcon}
          autoComplete="off"
          erreur={messageChamp(errors.nomComplet)}
        />
        <Champ
          {...register('email')}
          type="email"
          libelle={acces('email')}
          icone={EnvelopeSimpleIcon}
          autoComplete="off"
          erreur={messageChamp(errors.email)}
        />
      </div>
      <ChoixRole {...register('codeRole')} libelle={t('roleChoix')} roles={roles} />
      {errors.codeRole && (
        <p role="alert" className="text-caption text-danger">
          {messageChamp(errors.codeRole)}
        </p>
      )}
      <Bandeau>{t('noteInvitation')}</Bandeau>
      <div className="flex flex-col-reverse gap-2.5 tablette:flex-row tablette:justify-end">
        <Bouton variante="secondaire" onClick={surFermeture}>
          {commun('annuler')}
        </Bouton>
        <Bouton type="submit" chargement={isSubmitting}>
          {t('envoyerInvitation')}
        </Bouton>
      </div>
    </form>
  );
}
