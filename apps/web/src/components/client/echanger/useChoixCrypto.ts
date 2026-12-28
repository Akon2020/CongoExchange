import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { usePortefeuille } from '@/hooks/useActifs';
import { useCryptos } from '@/hooks/useEchange';
import type { Crypto } from '@/lib/api/services';

/** Crypto du parcours : celle de l'adresse (`?crypto=USDT`), puis celle que le client choisit. */
export function useChoixCrypto(estProposee: (crypto: Crypto) => boolean) {
  const demandee = useSearchParams().get('crypto')?.toUpperCase();
  const { data, error, refetch } = useCryptos();
  const { data: portefeuille } = usePortefeuille();
  const [choisie, choisir] = useState(demandee);
  const options = data?.filter(estProposee) ?? [];
  const crypto = options.find(({ symbole }) => symbole === choisie) ?? options[0];
  const disponible = (symbole: string | undefined) =>
    portefeuille && (portefeuille.actifs.find((actif) => actif.symbole === symbole)?.disponible ?? '0');
  return {
    chargee: data !== undefined,
    erreur: error,
    relire: refetch,
    options,
    crypto,
    choisir,
    /** Solde utilisable, absent tant que l'API n'a pas répondu. */
    disponible,
    solde: disponible(crypto?.symbole),
  };
}

export type ChoixDeCrypto = ReturnType<typeof useChoixCrypto>;
