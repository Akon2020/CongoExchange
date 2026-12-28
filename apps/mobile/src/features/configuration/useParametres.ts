import { queryOptions, useQuery } from '@tanstack/react-query';
import { PLATEFORME, VERSION } from '@/config/application';
import { api, lire } from '@/services/api/client';
import { definirDelaiInactivite } from '@/services/verrouillage';
import { etatMaintenance, etatVersion } from './etats';

/** Les mêmes pour tous les comptes : gardées à la déconnexion. */
const PUBLIQUE = { staleTime: 10 * 60_000, meta: { publique: true } };

const CONFIGURATION = queryOptions({
  queryKey: ['configuration'],
  queryFn: async () => {
    const configuration = await lire(api.GET('/v1/config/public'));
    definirDelaiInactivite(configuration.parametres['sessions.inactiviteClientMinutes']);
    return configuration;
  },
  ...PUBLIQUE,
});

/**
 * Lit la configuration au lancement, puis la garde à jour tant que l'application est ouverte : une maintenance
 * ou une nouvelle version minimale peut arriver en cours d'usage. À n'appeler que dans le gabarit racine.
 */
export function useSuivreConfiguration() {
  useQuery({
    ...CONFIGURATION,
    staleTime: 60_000,
    // Pendant une maintenance, la reprise doit se voir sans attendre.
    refetchInterval: ({ state }) =>
      state.data?.parametres['maintenance.active'] === true ? 60_000 : 5 * 60_000,
  });
}

export function useParametresPublics() {
  return useQuery({ ...CONFIGURATION, select: ({ parametres }) => parametres });
}

export function useMaintenance() {
  const { data, dataUpdatedAt } = useQuery(CONFIGURATION);
  return data ? etatMaintenance(data, new Date(dataUpdatedAt)) : null;
}

export function useMiseAJour() {
  const { data } = useQuery(CONFIGURATION);
  return data ? etatVersion(data, PLATEFORME, VERSION) : null;
}

/** Valeur d'un paramètre public, absente tant que l'API n'a pas répondu ou si elle est vide. */
export function useParametreNombre(cle: string): number | undefined {
  const valeur = useParametresPublics().data?.[cle];
  return typeof valeur === 'number' ? valeur : undefined;
}

export function useParametreTexte(cle: string): string | undefined {
  const valeur = useParametresPublics().data?.[cle];
  return typeof valeur === 'string' && valeur !== '' ? valeur : undefined;
}

export function usePays() {
  return useQuery({
    queryKey: ['pays'],
    queryFn: () => lire(api.GET('/v1/pays')),
    select: ({ donnees }) => donnees,
    ...PUBLIQUE,
  });
}
