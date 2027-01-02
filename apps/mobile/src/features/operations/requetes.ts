import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { api, lire } from '@/services/api/client';
import { estFinie } from './etapes';
import type { components, paths } from '@/services/api/schema';

export type Operation = components['schemas']['Operations']['donnees'][number];
export type DetailOperation = components['schemas']['Operation'];

type Filtres = Omit<NonNullable<paths['/v1/operations']['get']['parameters']['query']>, 'curseur' | 'limite'>;

const PAR_PAGE = 20;
const RELECTURE_MS = 30_000;

const lister = (query: Filtres & { curseur?: string; limite: number }) =>
  lire(api.GET('/v1/operations', { params: { query } }));

/** Les dernières opérations, toutes cryptos confondues ou pour une seule. */
export function useOperationsRecentes(limite: number, symbole?: string) {
  return useQuery({
    queryKey: ['operations', 'recentes', limite, symbole],
    queryFn: () => lister({ limite, symbole }),
  });
}

/** Dernier achat dont le paiement est attendu. */
export function useAchatEnAttente() {
  return useQuery({
    queryKey: ['operations', 'enAttentePaiement'],
    queryFn: () => lister({ type: 'achat', statut: 'enAttentePaiement', limite: 1 }),
    select: ({ donnees }) => donnees[0] ?? null,
  });
}

export function useActivite(filtres: Filtres) {
  return useInfiniteQuery({
    queryKey: ['operations', 'activite', filtres],
    queryFn: ({ pageParam }) => lister({ ...filtres, curseur: pageParam, limite: PAR_PAGE }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: ({ curseurSuivant }) => curseurSuivant,
  });
}

/** Nombre d'opérations que donneraient des filtres pas encore appliqués. */
export function useNombreOperations(filtres: Filtres) {
  return useQuery({
    queryKey: ['operations', 'nombre', filtres],
    queryFn: () => lister({ ...filtres, limite: 1 }),
    select: ({ total }) => total,
  });
}

export function useOperation(reference: string) {
  return useQuery({
    queryKey: ['operations', 'detail', reference],
    queryFn: () => lire(api.GET('/v1/operations/{reference}', { params: { path: { reference } } })),
    // L'équipe et le réseau font avancer l'opération sans le client.
    refetchInterval: ({ state }) => state.data && !estFinie(state.data.statut) && RELECTURE_MS,
  });
}
