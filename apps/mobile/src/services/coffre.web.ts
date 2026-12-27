import type { CleCoffre } from './coffre';

// Le navigateur sert seulement à contrôler l'interface : rien n'y est gardé après la fermeture de la page.
const memoire = new Map<CleCoffre, string>();

export const coffre = {
  lire: (cle: CleCoffre) => Promise.resolve(memoire.get(cle) ?? null),
  ecrire: (cle: CleCoffre, valeur: string) => Promise.resolve(void memoire.set(cle, valeur)),
  effacer: (cle: CleCoffre) => Promise.resolve(void memoire.delete(cle)),
};
