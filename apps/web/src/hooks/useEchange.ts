import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import type { Espace } from '@/config/espaces';
import { ErreurApi } from '@/lib/api/erreurs';
import { api, lire } from '@/lib/api/navigateur';
import type { paths } from '@/lib/api/schema';
import {
  creerOperation,
  type CompteMobileMoney,
  type DetailOperation,
  type NouvelleOperation,
} from '@/lib/api/services';
import { activite } from '@/lib/session';
import { useLecturePartagee } from './useDonnees';

export type DemandeCotation = paths['/v1/cotations']['get']['parameters']['query'];

const DELAI_SAISIE_MS = 350;
export const DUREE_COTATION_MS = 60_000;
const PRESENCE_MS = 2 * 60_000;

/** Un relevé automatique ne doit pas prolonger la session d'un poste abandonné. */
export const estPresent = (espace: Espace = 'client') => Date.now() - activite.lire(espace) < PRESENCE_MS;

function useValeurPosee<T>(valeur: T, delai: number): T {
  const [posee, setPosee] = useState(valeur);
  useEffect(() => {
    const minuterie = setTimeout(() => setPosee(valeur), delai);
    return () => clearTimeout(minuterie);
  }, [valeur, delai]);
  return posee;
}

/** Montants calculés par l'API pour la saisie en cours. Pendant la frappe, il n'y a pas de cotation. */
export function useCotation(demande: DemandeCotation | null) {
  const saisie = demande && JSON.stringify(demande);
  const posee = useValeurPosee(saisie, DELAI_SAISIE_MS);
  const { data, error, dataUpdatedAt, refetch, isFetching } = useQuery({
    queryKey: ['cotation', posee],
    queryFn: () =>
      lire(api.client.GET('/v1/cotations', { params: { query: JSON.parse(posee ?? '{}') as DemandeCotation } })),
    enabled: posee !== null,
    staleTime: DUREE_COTATION_MS,
    gcTime: 0,
    refetchInterval: () => estPresent() && DUREE_COTATION_MS,
  });
  const aJour = saisie !== null && saisie === posee;
  return {
    cotation: aJour && !error ? data : undefined,
    erreur: aJour ? error : null,
    enAttente: saisie !== null && (!aJour || (!data && !error)),
    releveeA: dataUpdatedAt,
    enReleve: isFetching,
    relever: refetch,
  };
}

export type EtatCotation = ReturnType<typeof useCotation>;

export function useCryptos() {
  return useLecturePartagee({
    queryKey: ['cryptos'],
    queryFn: () => lire(api.client.GET('/v1/cryptos')),
    select: ({ donnees }) => donnees,
    staleTime: 10 * 60_000,
  });
}

const COMPTES = ['comptesMobileMoney'];

export function useComptesMobileMoney() {
  return useLecturePartagee({
    queryKey: COMPTES,
    queryFn: () => lire(api.client.GET('/v1/comptes-mobile-money')),
    select: ({ donnees }) => donnees,
  });
}

/** Chaque action sur les comptes renvoie la liste complète. */
export function useActionComptes<Saisie>(
  action: (saisie: Saisie) => Promise<{ donnees: CompteMobileMoney[] }>,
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

export function useDestinatairesRecents() {
  return useLecturePartagee({
    queryKey: ['destinataires'],
    queryFn: () => lire(api.client.GET('/v1/operations/destinataires')),
    select: ({ donnees }) => donnees,
  });
}

/** Range l'opération reçue, puis rend périmés les listes et les soldes. */
function actualiser(requetes: QueryClient, operation: DetailOperation) {
  void requetes.invalidateQueries({ queryKey: ['operations'] });
  void requetes.invalidateQueries({ queryKey: ['portefeuille'] });
  requetes.setQueryData(['operations', 'detail', operation.reference], operation);
}

/** Ce qui identifie une demande : un cours qui change après une coupure n'en fait pas une autre. */
function empreinteDe({ type, corps }: NouvelleOperation): string {
  return JSON.stringify([type, { ...corps, attendu: undefined }]);
}

export function useCreationOperation(surSucces: (operation: DetailOperation) => void) {
  const requetes = useQueryClient();
  const envoi = useRef<{ empreinte: string; cle: string }>(null);
  return useMutation({
    mutationFn: (demande: NouvelleOperation) => {
      const empreinte = empreinteDe(demande);
      if (envoi.current?.empreinte !== empreinte) envoi.current = { empreinte, cle: crypto.randomUUID() };
      return creerOperation(demande, envoi.current.cle);
    },
    onSuccess: (operation) => {
      envoi.current = null;
      actualiser(requetes, operation);
      surSucces(operation);
    },
    onError: (erreur) => {
      // Sans réponse, l'opération existe peut-être : la clé est gardée pour le nouvel essai.
      if (!(erreur instanceof ErreurApi) || erreur.estPassagere) return;
      envoi.current = null;
      if (erreur.code === 'COTATION_MODIFIEE') void requetes.invalidateQueries({ queryKey: ['cotation'] });
    },
  });
}

export function useActionOperation<Saisie = void>(
  action: (saisie: Saisie) => Promise<DetailOperation>,
  surSucces?: (operation: DetailOperation) => void,
) {
  const requetes = useQueryClient();
  return useMutation({
    mutationFn: action,
    onSuccess: (operation) => {
      actualiser(requetes, operation);
      surSucces?.(operation);
    },
    // Un refus signale souvent un statut qui a changé entre-temps.
    onError: (erreur) => {
      if (erreur instanceof ErreurApi && !erreur.estPassagere) {
        void requetes.invalidateQueries({ queryKey: ['operations'] });
      }
    },
  });
}
