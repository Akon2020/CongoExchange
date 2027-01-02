import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { api, lire } from '@/lib/api/navigateur';
import type { paths } from '@/lib/api/schema';
import type { Envoi, Ordre, Retrait } from '@/lib/api/services';
import { lireEnAdresse } from '@/lib/images';
import { useLecturePartagee, usePermissions } from './useDonnees';
import { estPresent } from './useEchange';

type Requete<Chemin extends '/v1/ordres' | '/v1/retraits' | '/v1/envois'> = Omit<
  NonNullable<paths[Chemin]['get']['parameters']['query']>,
  'curseur' | 'debutJour'
>;
export type FiltresOrdres = Requete<'/v1/ordres'>;
export type FiltresRetraits = Requete<'/v1/retraits'>;
export type FiltresEnvois = Requete<'/v1/envois'>;

/** Opérations suivies par l'équipe. Toute action relit les clés qui commencent par `suivi`. */
const CLE_SUIVI = ['suivi'];
const RELEVE_MS = 30_000;

/** « Aujourd'hui » commence à minuit sur le poste du membre. */
const debutJour = () => new Date(new Date().setHours(0, 0, 0, 0)).toISOString();

const PAGES = {
  initialPageParam: null as string | null,
  getNextPageParam: ({ curseurSuivant }: { curseurSuivant: string | null }) => curseurSuivant,
};

/** Relit les files et leurs chiffres tant que quelqu'un est devant l'écran. */
export function useActualisationAuto(active: boolean) {
  const requetes = useQueryClient();
  useEffect(() => {
    if (!active) return undefined;
    const minuterie = setInterval(() => {
      if (estPresent('equipe')) void requetes.invalidateQueries({ queryKey: CLE_SUIVI });
    }, RELEVE_MS);
    return () => clearInterval(minuterie);
  }, [active, requetes]);
}

export function useOrdres(filtres: FiltresOrdres) {
  return useInfiniteQuery({
    queryKey: [...CLE_SUIVI, 'ordres', filtres],
    queryFn: ({ pageParam }) => {
      const query = { ...filtres, debutJour: debutJour(), curseur: pageParam ?? undefined };
      return lire(api.equipe.GET('/v1/ordres', { params: { query } }));
    },
    ...PAGES,
  });
}

export function useRetraits(filtres: FiltresRetraits) {
  return useInfiniteQuery({
    queryKey: [...CLE_SUIVI, 'retraits', filtres],
    queryFn: ({ pageParam }) => {
      const query = { ...filtres, debutJour: debutJour(), curseur: pageParam ?? undefined };
      return lire(api.equipe.GET('/v1/retraits', { params: { query } }));
    },
    ...PAGES,
  });
}

export function useEnvois(filtres: FiltresEnvois) {
  return useInfiniteQuery({
    queryKey: [...CLE_SUIVI, 'envois', filtres],
    queryFn: ({ pageParam }) => {
      const query = { ...filtres, debutJour: debutJour(), curseur: pageParam ?? undefined };
      return lire(api.equipe.GET('/v1/envois', { params: { query } }));
    },
    ...PAGES,
  });
}

/** Chiffres des files, lus aussi par le menu. */
export function useResumeOrdres() {
  const { voir } = usePermissions();
  return useLecturePartagee({
    queryKey: [...CLE_SUIVI, 'resume', 'ordres'],
    queryFn: () => lire(api.equipe.GET('/v1/ordres/resume', { params: { query: { debutJour: debutJour() } } })),
    enabled: voir('ordres.voir'),
  });
}

export function useResumeRetraits() {
  const { voir } = usePermissions();
  return useLecturePartagee({
    queryKey: [...CLE_SUIVI, 'resume', 'retraits'],
    queryFn: () => lire(api.equipe.GET('/v1/retraits/resume')),
    enabled: voir('retraits.voir'),
  });
}

export function useResumeEnvois() {
  const { voir } = usePermissions();
  return useLecturePartagee({
    queryKey: [...CLE_SUIVI, 'resume', 'envois'],
    queryFn: () => lire(api.equipe.GET('/v1/envois/resume', { params: { query: { debutJour: debutJour() } } })),
    enabled: voir('envois.voir'),
  });
}

type Suivie = { ordre: Ordre; retrait: Retrait; envoi: Envoi };
const cleDetail = (nature: keyof Suivie, reference: string) => [...CLE_SUIVI, 'detail', nature, reference];

export function useOrdre(reference: string) {
  const { voir } = usePermissions();
  return useQuery({
    queryKey: cleDetail('ordre', reference),
    queryFn: () => lire(api.equipe.GET('/v1/ordres/{reference}', { params: { path: { reference } } })),
    enabled: voir('ordres.voir'),
    // Le client peut compléter sa déclaration pendant le contrôle.
    refetchOnWindowFocus: true,
  });
}

export function useRetrait(reference: string) {
  return useQuery({
    queryKey: cleDetail('retrait', reference),
    queryFn: () => lire(api.equipe.GET('/v1/retraits/{reference}', { params: { path: { reference } } })),
  });
}

export function useEnvoi(reference: string) {
  return useQuery({
    queryKey: cleDetail('envoi', reference),
    queryFn: () => lire(api.equipe.GET('/v1/envois/{reference}', { params: { path: { reference } } })),
  });
}

/** Chaque lecture d'une preuve est inscrite dans le journal d'audit : elle n'est faite qu'une fois par écran. */
export function usePreuve(reference: string, enabled: boolean) {
  return useQuery({
    queryKey: ['preuve', reference],
    queryFn: async () => {
      const image = await lire(
        api.equipe.GET('/v1/ordres/{reference}/preuve', { params: { path: { reference } }, parseAs: 'blob' }),
      );
      return lireEnAdresse(image);
    },
    enabled,
    staleTime: Infinity,
    gcTime: 0,
  });
}

/** Action de l'équipe : la réponse remplace le détail affiché, puis les files sont relues. */
export function useActionSuivi<Nature extends keyof Suivie, Saisie = void>(
  nature: Nature,
  reference: string,
  action: (saisie: Saisie) => Promise<Suivie[Nature]>,
  surSucces?: () => void,
) {
  const requetes = useQueryClient();
  return useMutation({
    mutationFn: action,
    // Deux actions sur la même opération passent l'une après l'autre.
    scope: { id: `${nature}-${reference}` },
    onSuccess: (apres) => {
      requetes.setQueryData(cleDetail(nature, reference), apres);
      surSucces?.();
    },
    // Après un refus aussi : une autre personne a pu agir entre-temps.
    onSettled: () => requetes.invalidateQueries({ queryKey: CLE_SUIVI }),
  });
}
