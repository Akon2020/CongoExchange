import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { api, lire } from '@/lib/api/navigateur';
import type { paths } from '@/lib/api/schema';
import type { FaceDocument } from '@/lib/api/services';
import { lireEnAdresse } from '@/lib/images';
import { useLecturePartagee, usePermissions } from './useDonnees';

type Requete<Chemin extends keyof paths> = paths[Chemin] extends { get: { parameters: { query?: infer Q } } }
  ? Omit<NonNullable<Q>, 'curseur'>
  : never;
export type FiltresClients = Requete<'/v1/clients'>;
type FiltresVerifications = Requete<'/v1/verifications-identite'>;

const PAGES = {
  initialPageParam: null as string | null,
  getNextPageParam: ({ curseurSuivant }: { curseurSuivant: string | null }) => curseurSuivant,
};

/** Toute action sur un client ou sur son identité relit les clés qui commencent par `clients`. */
export const CLE_CLIENTS = ['clients'];

export function useClients(filtres: FiltresClients) {
  return useInfiniteQuery({
    queryKey: [...CLE_CLIENTS, 'liste', filtres],
    queryFn: ({ pageParam }) =>
      lire(api.equipe.GET('/v1/clients', { params: { query: { ...filtres, curseur: pageParam ?? undefined } } })),
    ...PAGES,
  });
}

export function useClient(idUtilisateur: string) {
  return useQuery({
    queryKey: [...CLE_CLIENTS, 'fiche', idUtilisateur],
    queryFn: () => lire(api.equipe.GET('/v1/clients/{idUtilisateur}', { params: { path: { idUtilisateur } } })),
  });
}

export function useOperationsClient(idUtilisateur: string) {
  return useInfiniteQuery({
    queryKey: [...CLE_CLIENTS, 'operations', idUtilisateur],
    queryFn: ({ pageParam }) =>
      lire(
        api.equipe.GET('/v1/clients/{idUtilisateur}/operations', {
          params: { path: { idUtilisateur }, query: { curseur: pageParam ?? undefined, limite: 20 } },
        }),
      ),
    ...PAGES,
  });
}

export function useConnexionsClient(idUtilisateur: string) {
  return useInfiniteQuery({
    queryKey: [...CLE_CLIENTS, 'connexions', idUtilisateur],
    queryFn: ({ pageParam }) =>
      lire(
        api.equipe.GET('/v1/clients/{idUtilisateur}/connexions', {
          params: { path: { idUtilisateur }, query: { curseur: pageParam ?? undefined, limite: 20 } },
        }),
      ),
    ...PAGES,
  });
}

export function useNotesClient(idUtilisateur: string) {
  return useInfiniteQuery({
    queryKey: [...CLE_CLIENTS, 'notes', idUtilisateur],
    queryFn: ({ pageParam }) =>
      lire(
        api.equipe.GET('/v1/clients/{idUtilisateur}/notes', {
          params: { path: { idUtilisateur }, query: { curseur: pageParam ?? undefined, limite: 20 } },
        }),
      ),
    ...PAGES,
  });
}

export function useVerifications(filtres: FiltresVerifications) {
  return useInfiniteQuery({
    queryKey: [...CLE_CLIENTS, 'verifications', filtres],
    queryFn: ({ pageParam }) =>
      lire(
        api.equipe.GET('/v1/verifications-identite', {
          params: { query: { ...filtres, curseur: pageParam ?? undefined } },
        }),
      ),
    ...PAGES,
  });
}

/** Chiffres de la file, lus aussi par le menu. */
export function useResumeVerifications() {
  const { voir } = usePermissions();
  return useLecturePartagee({
    queryKey: [...CLE_CLIENTS, 'verifications', 'resume'],
    queryFn: () => lire(api.equipe.GET('/v1/verifications-identite/resume')),
    enabled: voir('kyc.voir'),
  });
}

export const cleVerification = (idVerificationIdentite: string) => [
  ...CLE_CLIENTS,
  'verification',
  idVerificationIdentite,
];

export function useVerification(idVerificationIdentite: string) {
  const { voir } = usePermissions();
  return useQuery({
    queryKey: cleVerification(idVerificationIdentite),
    queryFn: () =>
      lire(
        api.equipe.GET('/v1/verifications-identite/{idVerificationIdentite}', {
          params: { path: { idVerificationIdentite } },
        }),
      ),
    enabled: voir('kyc.voir'),
  });
}

/**
 * Chaque lecture d'une pièce est inscrite dans le journal d'audit : une image affichée n'est pas
 * relue, et elle quitte la mémoire dès que l'écran se ferme.
 */
export function useImageIdentite(idVerificationIdentite: string, face: FaceDocument) {
  return useQuery({
    queryKey: ['imageIdentite', idVerificationIdentite, face],
    queryFn: async () => {
      const image = await lire(
        api.equipe.GET('/v1/verifications-identite/{idVerificationIdentite}/images/{face}', {
          params: { path: { idVerificationIdentite, face } },
          parseAs: 'blob',
        }),
      );
      return lireEnAdresse(image);
    },
    staleTime: Infinity,
    gcTime: 0,
  });
}
