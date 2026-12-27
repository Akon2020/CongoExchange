import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, lire } from '@/lib/api/navigateur';
import type { DemandeModification } from '@/lib/api/services';

/** Réglages lus par le back-office. Une demande appliquée les rend tous périmés. */
const RACINE = 'reglages';

function useListe<T>(nom: string, lecture: () => Promise<{ donnees: T[] }>) {
  return useQuery({ queryKey: [RACINE, nom], queryFn: lecture, select: ({ donnees }) => donnees });
}

export const useParametres = () => useListe('parametres', () => lire(api.equipe.GET('/v1/configuration/parametres')));
export const useDevises = () => useListe('devises', () => lire(api.equipe.GET('/v1/configuration/devises')));
export const usePaysGestion = () => useListe('pays', () => lire(api.equipe.GET('/v1/configuration/pays')));
export const useOperateurs = () => useListe('operateurs', () => lire(api.equipe.GET('/v1/configuration/operateurs')));
export const useCryptos = () => useListe('cryptos', () => lire(api.equipe.GET('/v1/configuration/cryptos')));
export const useReseaux = () => useListe('reseaux', () => lire(api.equipe.GET('/v1/configuration/reseaux')));
export const useNiveaux = () =>
  useListe('niveaux', () => lire(api.equipe.GET('/v1/configuration/niveaux-verification')));
export const useModelesMessages = () =>
  useListe('modeles', () => lire(api.equipe.GET('/v1/configuration/modeles-messages')));

/** À appeler après toute action qui change un réglage, ou l'état d'une demande. */
export function useActualiserReglages() {
  const requetes = useQueryClient();
  return () =>
    Promise.all([
      requetes.invalidateQueries({ queryKey: [RACINE] }),
      requetes.invalidateQueries({ queryKey: ['configuration'] }),
      requetes.invalidateQueries({ queryKey: ['pays'] }),
    ]);
}

/** Envoie une demande : un réglage simple s'applique aussitôt, les autres attendent une approbation. */
export function useDemande() {
  const actualiser = useActualiserReglages();
  return useMutation({
    mutationFn: async (body: DemandeModification) =>
      (await lire(api.equipe.POST('/v1/configuration/modifications', { body }))).donnees,
    onSettled: () => actualiser(),
  });
}
