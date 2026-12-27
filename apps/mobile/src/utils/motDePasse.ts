export const CRITERES = ['longueur', 'casse', 'chiffre'] as const;
export type Critere = (typeof CRITERES)[number];
export const FORCES = ['faible', 'moyenne', 'forte'] as const;

/** Mêmes critères que l'API, qui reste seule à décider. */
export function evaluerMotDePasse(valeur: string, longueurMinimale: number) {
  const criteres: Record<Critere, boolean> = {
    longueur: [...valeur].length >= longueurMinimale,
    casse: /\p{Lu}/u.test(valeur) && /\p{Ll}/u.test(valeur),
    chiffre: /\d/.test(valeur),
  };
  const estAccepte = Object.values(criteres).every(Boolean);
  const force: (typeof FORCES)[number] = estAccepte ? 'forte' : criteres.longueur ? 'moyenne' : 'faible';
  return { criteres, estAccepte, force };
}
