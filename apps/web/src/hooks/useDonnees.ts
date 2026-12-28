import { useQuery, type DefaultError, type UseQueryOptions, type UseQueryResult } from '@tanstack/react-query';
import { useLocale } from 'next-intl';
import type { Espace } from '@/config/espaces';
import { api, lire } from '@/lib/api/navigateur';
import { servicesSecurite } from '@/lib/api/services';
import { useEstHydrate } from './useEstHydrate';

/**
 * Lecture utilisée par plusieurs parties de la page. Next.js reprend le HTML du serveur partie par
 * partie : la dernière reprise peut trouver la réponse déjà reçue, alors que le serveur a affiché le
 * chargement. Elle affiche donc d'abord le chargement, comme lui.
 */
export function useLecturePartagee<Recu, Rendu = Recu>(
  options: UseQueryOptions<Recu, DefaultError, Rendu>,
): Pick<UseQueryResult<Rendu>, 'data' | 'error' | 'isPending' | 'refetch'> {
  const { data, error, isPending, refetch } = useQuery(options);
  return useEstHydrate()
    ? { data, error, isPending, refetch }
    : { data: undefined, error: null, isPending: true, refetch };
}

const TOUJOURS_VALABLE = { staleTime: 10 * 60_000 };

export function useParametresPublics() {
  return useLecturePartagee({
    queryKey: ['configuration'],
    queryFn: () => lire(api.client.GET('/v1/config/public')),
    select: ({ parametres }) => parametres,
    ...TOUJOURS_VALABLE,
  });
}

/** Valeur d'un paramètre public numérique, absente tant que l'API n'a pas répondu. */
export function useParametreNombre(cle: string): number | undefined {
  const valeur = useParametresPublics().data?.[cle];
  return typeof valeur === 'number' ? valeur : undefined;
}

export function usePays() {
  return useLecturePartagee({
    queryKey: ['pays'],
    queryFn: () => lire(api.client.GET('/v1/pays')),
    select: ({ donnees }) => donnees,
    ...TOUJOURS_VALABLE,
  });
}

/** Les noms viennent de l'API en français, et du navigateur dans les autres langues. */
export function useNomPays() {
  const langue = useLocale();
  return ({ codeIso2, nom }: { codeIso2: string; nom: string }) =>
    langue === 'fr'
      ? nom
      : (new Intl.DisplayNames([langue], { type: 'region' }).of(codeIso2.toUpperCase()) ?? nom);
}

export function useCompte() {
  return useLecturePartagee({ queryKey: ['compte'], queryFn: () => lire(api.client.GET('/v1/compte')) });
}

export function useIdentite() {
  return useLecturePartagee({ queryKey: ['identite'], queryFn: () => lire(api.client.GET('/v1/identite')) });
}

export function useSecuriteCompte() {
  return useLecturePartagee({ queryKey: ['securite', 'client'], queryFn: () => lire(api.client.GET('/v1/compte/securite')) });
}

export function useProfilMembre() {
  return useLecturePartagee({ queryKey: ['moi'], queryFn: () => lire(api.equipe.GET('/v1/equipe/moi')) });
}

export function useSecuriteMembre() {
  return useLecturePartagee({ queryKey: ['securite', 'equipe'], queryFn: () => lire(api.equipe.GET('/v1/equipe/moi/securite')) });
}

export function useSessions(espace: Espace) {
  return useLecturePartagee({
    queryKey: ['sessions', espace],
    queryFn: servicesSecurite[espace].lireSessions,
    select: ({ donnees }) => donnees,
  });
}

/** `voir` accepte la lecture seule, `agir` exige l'accès complet. L'API vérifie chaque demande. */
export function usePermissions() {
  const { data } = useProfilMembre();
  return {
    pretes: data !== undefined,
    voir: (code: string) => data?.permissions[code] !== undefined,
    agir: (code: string) => data?.permissions[code] === 'complet',
  };
}

/** Demandes de modification à traiter, pour le menu et pour les réglages qu'elles verrouillent. */
export function useModificationsEnAttente() {
  const { voir } = usePermissions();
  return useLecturePartagee({
    queryKey: ['reglages', 'enAttente'],
    queryFn: () =>
      lire(api.equipe.GET('/v1/configuration/modifications', { params: { query: { statut: 'enAttente', limite: 100 } } })),
    select: ({ donnees }) => donnees,
    enabled: voir('configuration.voir'),
  });
}
