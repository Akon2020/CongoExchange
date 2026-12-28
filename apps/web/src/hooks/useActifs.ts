import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocale } from 'next-intl';
import { api, lire } from '@/lib/api/navigateur';
import type { paths } from '@/lib/api/schema';
import { formaterMontant } from '@/lib/format';
import { useLecturePartagee } from './useDonnees';

/** Les cours sont relevés chaque minute. Leur lecture est publique : elle ne prolonge pas la session. */
const SUIVI_COURS = { refetchInterval: 60_000 };

export function useMarches() {
  return useLecturePartagee({
    queryKey: ['marches'],
    queryFn: () => lire(api.client.GET('/v1/marches')),
    select: ({ donnees }) => donnees,
    ...SUIVI_COURS,
  });
}

export function useMarche(symbole: string) {
  return useQuery({
    queryKey: ['marches', symbole],
    queryFn: () => lire(api.client.GET('/v1/marches/{symbole}', { params: { path: { symbole } } })),
    ...SUIVI_COURS,
  });
}

type RouteHistorique = paths['/v1/marches/{symbole}/historique']['get'];
export type PeriodeCours = NonNullable<NonNullable<RouteHistorique['parameters']['query']>['periode']>;

export function useHistorique(symbole: string, periode: PeriodeCours) {
  return useQuery({
    queryKey: ['marches', symbole, periode],
    queryFn: () =>
      lire(
        api.client.GET('/v1/marches/{symbole}/historique', { params: { path: { symbole }, query: { periode } } }),
      ),
    select: ({ donnees }) => donnees,
  });
}

const FAVORIS = ['favoris'];

export function useFavoris() {
  const requetes = useQueryClient();
  const { data, error, refetch } = useLecturePartagee({
    queryKey: FAVORIS,
    queryFn: () => lire(api.client.GET('/v1/favoris')),
    select: ({ donnees }) => donnees,
  });
  const { mutate } = useMutation({
    mutationFn: ({ symbole, ajouter }: { symbole: string; ajouter: boolean }) => {
      const params = { params: { path: { symbole } } };
      return lire(
        ajouter ? api.client.PUT('/v1/favoris/{symbole}', params) : api.client.DELETE('/v1/favoris/{symbole}', params),
      );
    },
    // L'étoile change aussitôt ; la relecture la corrige si l'API a refusé.
    onMutate: ({ symbole, ajouter }) =>
      requetes.setQueryData<{ donnees: string[] }>(FAVORIS, (avant) => {
        const autres = (avant?.donnees ?? []).filter((favori) => favori !== symbole);
        return { donnees: ajouter ? [...autres, symbole] : autres };
      }),
    onSettled: () => requetes.invalidateQueries({ queryKey: FAVORIS }),
  });
  const basculer = (symbole: string) => mutate({ symbole, ajouter: !data?.includes(symbole) });
  return { favoris: data, error, refetch, basculer };
}

export function usePortefeuille() {
  return useLecturePartagee({ queryKey: ['portefeuille'], queryFn: () => lire(api.client.GET('/v1/portefeuille')) });
}

export function useDevisesAffichage() {
  return useLecturePartagee({
    queryKey: ['devises'],
    queryFn: () => lire(api.client.GET('/v1/devises')),
    // Sans taux, une devise ne peut rien afficher.
    select: ({ donnees }) => donnees.filter(({ unitesParUsd }) => unitesParUsd !== null),
    staleTime: 10 * 60_000,
  });
}

/** Écrit un montant dans sa devise, ou avec son code en attendant la réponse de l'API. */
export function useFormaterDevise() {
  const { data } = useDevisesAffichage();
  const langue = useLocale();
  return (valeur: string, code: string) => {
    const { symbole = code, decimales = 2 } = data?.find((devise) => devise.code === code) ?? {};
    return formaterMontant(valeur, symbole, langue, decimales);
  };
}

export function useChoixDevise() {
  const requetes = useQueryClient();
  return useMutation({
    mutationFn: (codeDeviseAffichage: string) =>
      lire(api.client.PATCH('/v1/compte/preferences', { body: { codeDeviseAffichage } })),
    onSuccess: () =>
      Promise.all([
        requetes.invalidateQueries({ queryKey: ['portefeuille'] }),
        requetes.invalidateQueries({ queryKey: ['compte'] }),
      ]),
  });
}

type FiltresOperations = NonNullable<paths['/v1/operations']['get']['parameters']['query']>;

const listerOperations = (query: FiltresOperations) => lire(api.client.GET('/v1/operations', { params: { query } }));

export function useOperationsRecentes(nombre: number) {
  return useLecturePartagee({
    queryKey: ['operations', 'recentes', nombre],
    queryFn: () => listerOperations({ limite: nombre }),
  });
}

/** Dernier achat dont le paiement est attendu. */
export function useAchatEnAttente() {
  return useLecturePartagee({
    queryKey: ['operations', 'enAttentePaiement'],
    queryFn: () => listerOperations({ type: 'achat', statut: 'enAttentePaiement', limite: 1 }),
    select: ({ donnees }) => donnees[0] ?? null,
  });
}

export function useActivite(filtres: Omit<FiltresOperations, 'curseur'>, enabled: boolean) {
  return useInfiniteQuery({
    queryKey: ['operations', 'activite', filtres],
    queryFn: ({ pageParam }) => listerOperations({ ...filtres, curseur: pageParam ?? undefined }),
    initialPageParam: null as string | null,
    getNextPageParam: ({ curseurSuivant }) => curseurSuivant,
    enabled,
  });
}

export function useOperation(reference: string) {
  return useQuery({
    queryKey: ['operations', 'detail', reference],
    queryFn: () => lire(api.client.GET('/v1/operations/{reference}', { params: { path: { reference } } })),
    // Le statut change sans le client : il est relu à son retour sur l'onglet, qui est une action de sa part.
    refetchOnWindowFocus: true,
  });
}
