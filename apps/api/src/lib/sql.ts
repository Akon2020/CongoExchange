/** Le pilote rend le résultat d'une comparaison en chaîne : « 0 » serait vrai pour JavaScript. */
export const vrai = (valeur: number | string | null): boolean => Number(valeur) === 1;

/** Les jokers saisis dans une recherche sont des caractères comme les autres. */
export const echapperJokers = (texte: string): string => texte.replace(/[\\%_]/g, '\\$&');
