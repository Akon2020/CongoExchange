import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCompte } from '@/features/compte/useCompte';
import { usePays } from '@/features/configuration/useParametres';
import { api, lire } from '@/services/api/client';
import type { components } from '@/services/api/schema';

type ListeComptes = components['schemas']['ComptesMobileMoney'];
export type CompteMobileMoney = ListeComptes['donnees'][number];

const COMPTES = ['comptesMobileMoney'];
const cible = (idCompteMobileMoney: string) => ({ params: { path: { idCompteMobileMoney } } });

export const servicesMobileMoney = {
  demanderCode: (body: { operateur: string; numero: string }) =>
    lire(api.POST('/v1/comptes-mobile-money/codes', { body })),
  ajouter: (body: { operateur: string; numero: string; code: string }) =>
    lire(api.POST('/v1/comptes-mobile-money', { body })),
  choisirParDefaut: (idCompte: string) =>
    lire(api.POST('/v1/comptes-mobile-money/{idCompteMobileMoney}/par-defaut', cible(idCompte))),
  retirer: (idCompte: string) => lire(api.DELETE('/v1/comptes-mobile-money/{idCompteMobileMoney}', cible(idCompte))),
};

export function useComptesMobileMoney() {
  return useQuery({
    queryKey: COMPTES,
    queryFn: () => lire(api.GET('/v1/comptes-mobile-money')),
    select: ({ donnees }) => donnees,
  });
}

/** Chaque action sur les comptes renvoie la liste complète. */
export function useActionComptes<Saisie = void>(
  action: (saisie: Saisie) => Promise<ListeComptes>,
  surSucces?: (comptes: CompteMobileMoney[]) => void,
) {
  const requetes = useQueryClient();
  return useMutation({
    mutationFn: action,
    onSuccess: (liste) => {
      requetes.setQueryData(COMPTES, liste);
      surSucces?.(liste.donnees);
    },
    // Une action en plusieurs appels peut s'arrêter en route.
    onError: () => requetes.invalidateQueries({ queryKey: COMPTES }),
  });
}

/** Pays du client, avec ses opérateurs ouverts. */
export function usePaysDuCompte() {
  const { data: compte } = useCompte();
  const { data: pays } = usePays();
  return pays?.find(({ codeIso2 }) => codeIso2 === compte?.pays.codeIso2);
}
