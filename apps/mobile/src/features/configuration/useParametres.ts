import { useQuery } from '@tanstack/react-query';
import { api, lire } from '@/services/api/client';
import { definirDelaiInactivite } from '@/services/verrouillage';

/** Les mêmes pour tous les comptes : gardées à la déconnexion. */
const PUBLIQUE = { staleTime: 10 * 60_000, meta: { publique: true } };

export function useParametresPublics() {
  return useQuery({
    queryKey: ['configuration'],
    queryFn: async () => {
      const { parametres } = await lire(api.GET('/v1/config/public'));
      definirDelaiInactivite(parametres['sessions.inactiviteClientMinutes']);
      return parametres;
    },
    ...PUBLIQUE,
  });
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
