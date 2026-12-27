export interface RegleMotDePasse {
  longueurMinimale: number;
  specialObligatoire: boolean;
}

export type Critere = 'longueur' | 'casse' | 'chiffre' | 'special';

/** Mêmes critères que l'API, qui reste seule à décider. */
export function evaluerMotDePasse(valeur: string, { longueurMinimale, specialObligatoire }: RegleMotDePasse) {
  const criteres: Record<Critere, boolean> = {
    longueur: [...valeur].length >= longueurMinimale,
    casse: /\p{Lu}/u.test(valeur) && /\p{Ll}/u.test(valeur),
    chiffre: /\d/.test(valeur),
    special: /[^\p{L}\d\s]/u.test(valeur),
  };
  const { longueur, casse, chiffre, special } = criteres;
  return {
    criteres,
    /** De 0 à 4, pour la jauge. */
    force: Object.values(criteres).filter(Boolean).length,
    estAccepte: longueur && casse && chiffre && (special || !specialObligatoire),
  };
}
