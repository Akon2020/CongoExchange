'use client';

import { EnvelopeSimpleIcon } from '@phosphor-icons/react/ssr';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useFormatter, useTranslations } from 'next-intl';
import { ErreurChargement } from '@/components/commun/ErreurChargement';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton } from '@/components/ui/Bouton';
import { Carte } from '@/components/ui/Carte';
import { Etiquette } from '@/components/ui/Etiquette';
import { useMessageErreur } from '@/hooks/useErreurs';
import { api, lire } from '@/lib/api/navigateur';
import type { InvitationMembre } from '@/lib/api/services';
import type { Annonce } from './PageEquipe';

type Action = { type: 'renvoyer' | 'annuler'; invitation: InvitationMembre };

export function InvitationsEnAttente({ surAnnonce }: { surAnnonce: (annonce: Annonce) => void }) {
  const t = useTranslations('admin.equipe');
  const format = useFormatter();
  const messageErreur = useMessageErreur();
  const requetes = useQueryClient();
  const invitations = useQuery({
    queryKey: ['equipe', 'invitations'],
    queryFn: () => lire(api.equipe.GET('/v1/equipe/invitations')),
  });
  const action = useMutation({
    mutationFn: async ({ type, invitation: { idInvitation, email } }: Action): Promise<Annonce> => {
      const params = { path: { idInvitation } };
      if (type === 'annuler') {
        await lire(api.equipe.DELETE('/v1/equipe/invitations/{idInvitation}', { params }));
        return { ton: 'succes', texte: t('invitationAnnulee') };
      }
      const { emailEnvoye } = await lire(
        api.equipe.POST('/v1/equipe/invitations/{idInvitation}/renvoi', { params }),
      );
      return emailEnvoye
        ? { ton: 'succes', texte: t('renvoyee', { email }) }
        : { ton: 'attention', texte: t('emailEchoue') };
    },
    onSuccess: surAnnonce,
    onSettled: () => requetes.invalidateQueries({ queryKey: ['equipe', 'invitations'] }),
  });

  if (invitations.error) {
    return (
      <Carte>
        <ErreurChargement erreur={invitations.error} surNouvelEssai={invitations.refetch} />
      </Carte>
    );
  }
  const liste = invitations.data?.donnees ?? [];
  if (liste.length === 0) return null;
  const enCours = (type: Action['type'], { idInvitation }: InvitationMembre) =>
    action.isPending && action.variables.type === type && action.variables.invitation.idInvitation === idInvitation;

  return (
    <Carte>
      <h2 className="mb-2 text-h3">{t('invitations', { nombre: liste.length })}</h2>
      {action.error && <Bandeau ton="erreur">{messageErreur(action.error)}</Bandeau>}
      <ul>
        {liste.map((invitation) => (
          <li
            key={invitation.idInvitation}
            className="flex flex-wrap items-center gap-3 border-b border-divider py-3 last:border-b-0"
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-surface-2">
              <EnvelopeSimpleIcon className="size-5 text-text-2" aria-hidden />
            </span>
            <div className="min-w-50 flex-1">
              <p className="text-body-small font-semibold">{invitation.nomComplet}</p>
              <p className="text-caption font-normal break-words text-text-3">
                {invitation.email} · {invitation.nomRole}
              </p>
            </div>
            {invitation.estExpiree ? (
              <Etiquette ton="warning">{t('expiree')}</Etiquette>
            ) : (
              <span className="text-caption text-text-2">
                {t('expireLe', {
                  date: format.dateTime(new Date(invitation.dateExpiration), {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  }),
                })}
              </span>
            )}
            <div className="flex gap-2">
              <Bouton
                variante="secondaire"
                taille="compact"
                chargement={enCours('renvoyer', invitation)}
                onClick={() => action.mutate({ type: 'renvoyer', invitation })}
              >
                {t('renvoyer')}
              </Bouton>
              <Bouton
                variante="danger"
                taille="compact"
                chargement={enCours('annuler', invitation)}
                onClick={() => action.mutate({ type: 'annuler', invitation })}
              >
                {t('annulerInvitation')}
              </Bouton>
            </div>
          </li>
        ))}
      </ul>
    </Carte>
  );
}
