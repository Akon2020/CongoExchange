import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { uuid } from 'expo';
import { useRef } from 'react';
import { preparerPhoto } from '@/features/identite/photos';
import type { DetailOperation } from '@/features/operations/requetes';
import { useRetarde } from '@/hooks/useRetarde';
import { api, envoyerImage, lire } from '@/services/api/client';
import { ErreurApi } from '@/services/api/erreurs';
import type { components, paths } from '@/services/api/schema';
import { effacerFichier, lireFichier } from '@/services/fichiers';

type Schemas = components['schemas'];
export type Crypto = Schemas['ListeCryptos']['donnees'][number];
export type Cotation = Schemas['Cotation'];
export type Destinataire = Schemas['Destinataire'];
export type DemandeCotation = paths['/v1/cotations']['get']['parameters']['query'];

/** Opération à créer, avec les montants que le client a vus (`attendu`). */
export type NouvelleOperation =
  | { type: 'achat'; corps: Schemas['NouvelAchat'] }
  | { type: 'vente'; corps: Schemas['NouvelleVente'] }
  | { type: 'conversion'; corps: Schemas['NouvelleConversion'] }
  | { type: 'envoi'; corps: Schemas['NouvelEnvoi'] }
  | { type: 'retrait'; corps: Schemas['NouveauRetrait'] };

/** La même clé, renvoyée après une coupure, ne crée pas de seconde opération. */
function creer({ type, corps }: NouvelleOperation, cle: string): Promise<DetailOperation> {
  const params = { header: { 'Idempotency-Key': cle } };
  switch (type) {
    case 'achat':
      return lire(api.POST('/v1/operations/achats', { params, body: corps }));
    case 'vente':
      return lire(api.POST('/v1/operations/ventes', { params, body: corps }));
    case 'conversion':
      return lire(api.POST('/v1/operations/conversions', { params, body: corps }));
    case 'envoi':
      return lire(api.POST('/v1/operations/envois', { params, body: corps }));
    case 'retrait':
      return lire(api.POST('/v1/operations/retraits', { params, body: corps }));
  }
}

const cible = (reference: string) => ({ params: { path: { reference } } });

export const servicesOperation = {
  declarer: (reference: string, body: Schemas['PaiementDeclare']) =>
    lire(api.POST('/v1/operations/{reference}/paiement', { ...cible(reference), body })),
  /** Réduit la capture, l'envoie, puis efface la copie. */
  joindrePreuve: async (reference: string, originale: string): Promise<DetailOperation> => {
    const adresse = await preparerPhoto(originale);
    try {
      return await envoyerImage<DetailOperation>(`/v1/operations/${reference}/preuve`, await lireFichier(adresse));
    } finally {
      effacerFichier(adresse);
    }
  },
  annuler: (reference: string) => lire(api.POST('/v1/operations/{reference}/annulation', cible(reference))),
  confirmer: (reference: string, code: string) =>
    lire(api.POST('/v1/operations/{reference}/confirmation', { ...cible(reference), body: { code } })),
  renvoyerCode: (reference: string) => lire(api.POST('/v1/operations/{reference}/code', cible(reference))),
  chercherDestinataire: (email: string) => lire(api.POST('/v1/operations/destinataires', { body: { email } })),
};

const DUREE_COTATION_MS = 60_000;

/** Montants calculés par l'API pour la saisie en cours. Pendant la frappe, il n'y a pas de cotation. */
export function useCotation(demande: DemandeCotation | null) {
  const saisie = demande && JSON.stringify(demande);
  const posee = useRetarde(saisie);
  const { data, error, refetch } = useQuery({
    queryKey: ['cotation', posee],
    queryFn: () =>
      lire(api.GET('/v1/cotations', { params: { query: JSON.parse(posee ?? '{}') as DemandeCotation } })),
    enabled: posee !== null,
    staleTime: DUREE_COTATION_MS,
    gcTime: 0,
    refetchInterval: DUREE_COTATION_MS,
  });
  const aJour = saisie !== null && saisie === posee;
  return {
    cotation: aJour && !error ? data : undefined,
    erreur: aJour ? error : null,
    relever: refetch,
  };
}

export function useCryptos() {
  return useQuery({
    queryKey: ['cryptos'],
    queryFn: () => lire(api.GET('/v1/cryptos')),
    select: ({ donnees }) => donnees,
    staleTime: 10 * 60_000,
    meta: { publique: true },
  });
}

export function useDestinatairesRecents() {
  return useQuery({
    queryKey: ['destinataires'],
    queryFn: () => lire(api.GET('/v1/operations/destinataires')),
    select: ({ donnees }) => donnees,
  });
}

/** Range l'opération reçue, puis rend périmés les listes et les soldes. */
function actualiser(requetes: QueryClient, operation: DetailOperation) {
  void requetes.invalidateQueries({ queryKey: ['operations'] });
  void requetes.invalidateQueries({ queryKey: ['portefeuille'] });
  void requetes.invalidateQueries({ queryKey: ['destinataires'] });
  requetes.setQueryData(['operations', 'detail', operation.reference], operation);
}

/** Ce qui identifie une demande : un cours qui change après une coupure n'en fait pas une autre. */
const empreinteDe = ({ type, corps }: NouvelleOperation) => JSON.stringify([type, { ...corps, attendu: undefined }]);

export function useCreationOperation(surSucces: (operation: DetailOperation) => void) {
  const requetes = useQueryClient();
  const envoi = useRef<{ empreinte: string; cle: string }>(null);
  return useMutation({
    mutationFn: (demande: NouvelleOperation) => {
      const empreinte = empreinteDe(demande);
      if (envoi.current?.empreinte !== empreinte) envoi.current = { empreinte, cle: uuid.v4() };
      return creer(demande, envoi.current.cle);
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
