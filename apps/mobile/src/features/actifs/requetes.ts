import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, lire } from '@/services/api/client';
import type { components, paths } from '@/services/api/schema';
import { usePreferences } from '@/services/preferences';
import { formaterDecimal } from '@/utils/montants';

type Schemas = components['schemas'];
export type Marche = Schemas['Marches']['donnees'][number];
export type Portefeuille = Schemas['Portefeuille'];
export type Actif = Portefeuille['actifs'][number];

/** Les mêmes pour tous les comptes. Les cours sont relevés chaque minute. */
const COURS = { refetchInterval: 60_000, meta: { publique: true } };

export function useMarches() {
  return useQuery({
    queryKey: ['marches'],
    queryFn: () => lire(api.GET('/v1/marches')),
    select: ({ donnees }) => donnees,
    ...COURS,
  });
}

export function useMarche(symbole: string) {
  return useQuery({
    queryKey: ['marches', symbole],
    queryFn: () => lire(api.GET('/v1/marches/{symbole}', { params: { path: { symbole } } })),
    ...COURS,
  });
}

type RouteHistorique = paths['/v1/marches/{symbole}/historique']['get'];
export type PeriodeCours = NonNullable<NonNullable<RouteHistorique['parameters']['query']>['periode']>;

export function useHistorique(symbole: string, periode: PeriodeCours) {
  return useQuery({
    queryKey: ['marches', symbole, periode],
    queryFn: () =>
      lire(api.GET('/v1/marches/{symbole}/historique', { params: { path: { symbole }, query: { periode } } })),
    select: ({ donnees }) => donnees,
    meta: { publique: true },
  });
}

const FAVORIS = ['favoris'];
type Favoris = Schemas['Favoris'];

export function useFavoris() {
  const requetes = useQueryClient();
  const { data } = useQuery({
    queryKey: FAVORIS,
    queryFn: () => lire(api.GET('/v1/favoris')),
    select: ({ donnees }) => donnees,
  });
  const { mutate } = useMutation({
    mutationFn: ({ symbole, ajouter }: { symbole: string; ajouter: boolean }) => {
      const params = { params: { path: { symbole } } };
      return lire(ajouter ? api.PUT('/v1/favoris/{symbole}', params) : api.DELETE('/v1/favoris/{symbole}', params));
    },
    // L'étoile change aussitôt, et revient en arrière si l'API refuse.
    onMutate: ({ symbole, ajouter }) => {
      const avant = requetes.getQueryData<Favoris>(FAVORIS);
      const autres = (avant?.donnees ?? []).filter((favori) => favori !== symbole);
      requetes.setQueryData<Favoris>(FAVORIS, { donnees: ajouter ? [...autres, symbole] : autres });
      return avant;
    },
    onError: (_erreur, _demande, avant) => requetes.setQueryData(FAVORIS, avant),
    onSettled: () => requetes.invalidateQueries({ queryKey: FAVORIS }),
  });
  const basculer = (symbole: string) => mutate({ symbole, ajouter: !data?.includes(symbole) });
  return { favoris: data, basculer };
}

export function usePortefeuille() {
  return useQuery({ queryKey: ['portefeuille'], queryFn: () => lire(api.GET('/v1/portefeuille')) });
}

export const estNul = ({ disponible, enAttente }: Actif) => disponible === '0' && enAttente === '0';

export function useDevises() {
  return useQuery({
    queryKey: ['devises'],
    queryFn: () => lire(api.GET('/v1/devises')),
    // Sans taux, une devise ne peut rien afficher.
    select: ({ donnees }) => donnees.filter(({ unitesParUsd }) => unitesParUsd !== null),
    staleTime: 10 * 60_000,
    meta: { publique: true },
  });
}

/** Écrit un montant dans sa devise, ou avec son code en attendant la réponse de l'API. */
export function useEcrireDevise() {
  const { data } = useDevises();
  const langue = usePreferences((etat) => etat.langue);
  return (valeur: string, code: string) => {
    const { symbole = code, decimales = 2 } = data?.find((devise) => devise.code === code) ?? {};
    const nombre = formaterDecimal(valeur, langue, decimales);
    return { nombre, symbole, complet: `${nombre}\u00a0${symbole}` };
  };
}

export function useChoixDevise() {
  const requetes = useQueryClient();
  return useMutation({
    mutationFn: (codeDeviseAffichage: string) =>
      lire(api.PATCH('/v1/compte/preferences', { body: { codeDeviseAffichage } })),
    onSuccess: () => requetes.invalidateQueries({ queryKey: ['portefeuille'] }),
  });
}

const VOILE = '•••••';

/** Remplace un montant personnel par des points quand la personne a choisi de cacher ses soldes. */
export function useVoile() {
  const masques = usePreferences((etat) => etat.soldesMasques);
  return (texte: string) => (masques ? VOILE : texte);
}
