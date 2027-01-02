import type { Marche } from './requetes';

export type FiltreMarches = 'tous' | 'populaires' | 'favoris' | 'hausses' | 'baisses' | 'volume';

const nombre = (valeur: string | null) => Number(valeur ?? 0);

/** Filtre et trie les marchés. L'API les donne dans l'ordre choisi par l'équipe. */
export function filtrerMarches(marches: Marche[], filtre: FiltreMarches, favoris: string[] = []): Marche[] {
  switch (filtre) {
    case 'tous':
    case 'populaires':
      return marches;
    case 'favoris':
      return marches.filter(({ symbole }) => favoris.includes(symbole));
    case 'hausses':
      return marches
        .filter(({ variation24h }) => nombre(variation24h) > 0)
        .sort((a, b) => nombre(b.variation24h) - nombre(a.variation24h));
    case 'baisses':
      return marches
        .filter(({ variation24h }) => nombre(variation24h) < 0)
        .sort((a, b) => nombre(a.variation24h) - nombre(b.variation24h));
    case 'volume':
      return [...marches].sort((a, b) => nombre(b.volume24hUsd) - nombre(a.volume24hUsd));
  }
}

export const simplifier = (texte: string) =>
  texte
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

/** Cherche dans le symbole et le nom, sans tenir compte des accents. */
export function chercherMarches(marches: Marche[], recherche: string): Marche[] {
  const texte = simplifier(recherche.trim());
  return marches.filter(({ symbole, nom }) => simplifier(`${symbole} ${nom}`).includes(texte));
}
