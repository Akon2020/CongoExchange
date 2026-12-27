import { useQuery } from '@tanstack/react-query';
import { api, lire } from '@/services/api/client';
import type { components } from '@/services/api/schema';

type Schemas = components['schemas'];
export type Confirmation = Schemas['Confirmation'];
export type PreparationTotp = Schemas['PreparationTotp'];
export type SessionCompte = Schemas['Sessions']['donnees'][number];

export const CLE_SECURITE = ['securite'];
export const CLE_SESSIONS = ['sessions'];

export const useSecurite = () =>
  useQuery({ queryKey: CLE_SECURITE, queryFn: () => lire(api.GET('/v1/compte/securite')) });

export const useSessionsCompte = () =>
  useQuery({
    queryKey: CLE_SESSIONS,
    queryFn: () => lire(api.GET('/v1/compte/sessions')),
    select: ({ donnees }) => donnees,
  });

export const servicesSecurite = {
  regler: (body: Schemas['ReglagesSecurite']) => lire(api.PATCH('/v1/compte/securite', { body })),
  retirerAppareil: (idSession: string) =>
    lire(api.DELETE('/v1/compte/sessions/{idSession}', { params: { path: { idSession } } })),
  retirerAutresAppareils: () => lire(api.DELETE('/v1/compte/sessions')),
  changerMotDePasse: (body: Schemas['ChangementMotDePasse']) => lire(api.POST('/v1/compte/mot-de-passe', { body })),
  preparerTotp: (body: Confirmation) => lire(api.POST('/v1/compte/totp/preparation', { body })),
  activerTotp: (body: Schemas['ActivationTotp']) => lire(api.POST('/v1/compte/totp/activation', { body })),
  desactiverTotp: (body: Confirmation) => lire(api.POST('/v1/compte/totp/desactivation', { body })),
  regenererCodes: (body: Confirmation) => lire(api.POST('/v1/compte/codes-secours', { body })),
};
