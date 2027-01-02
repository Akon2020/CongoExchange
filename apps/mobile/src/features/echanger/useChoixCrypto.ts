import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { usePortefeuille } from '@/features/actifs/requetes';
import { useCryptos, type Crypto } from './requetes';

/** Crypto du parcours : celle de l'adresse (`?crypto=USDT`), puis celle que le client choisit. */
export function useChoixCrypto(estProposee: (crypto: Crypto) => boolean) {
  const { crypto: demandee } = useLocalSearchParams<{ crypto?: string }>();
  const requete = useCryptos();
  const { data: portefeuille } = usePortefeuille();
  const [choisie, choisir] = useState(demandee?.toUpperCase());
  const options = requete.data?.filter(estProposee) ?? [];
  const crypto = options.find(({ symbole }) => symbole === choisie) ?? options[0];
  /** Solde utilisable, absent tant que l'API n'a pas répondu. */
  const disponible = (symbole: string | undefined) =>
    portefeuille && (portefeuille.actifs.find((actif) => actif.symbole === symbole)?.disponible ?? '0');
  return { requete, options, crypto, choisir, disponible, solde: disponible(crypto?.symbole) };
}

export type ChoixDeCrypto = ReturnType<typeof useChoixCrypto>;
export const reseauxOuverts = (crypto: Crypto | undefined) => crypto?.reseaux.filter(({ estActif }) => estActif) ?? [];
