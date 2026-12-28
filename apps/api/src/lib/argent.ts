import { Decimal } from 'decimal.js';

// 36 chiffres au plus en base : les calculs restent exacts.
const Exact = Decimal.clone({ precision: 60 });

/** Même valeur, sans zéros inutiles ni notation scientifique (« 10.000 » devient « 10 »). */
export const normaliserDecimal = (valeur: string): string => new Exact(valeur).toFixed();

export const estSuperieur = (a: string, b: string): boolean => new Exact(a).greaterThan(b);

export const sontEgaux = (a: string, b: string): boolean => new Exact(a).equals(b);

export const additionner = (...valeurs: string[]): string => Exact.sum('0', ...valeurs).toFixed();

export const oppose = (valeur: string): string => new Exact(valeur).negated().toFixed();

export const multiplier = (a: string, b: string): string => new Exact(a).times(b).toFixed();

/** Arrondi au plus proche, avec toutes ses décimales (« 5 » devient « 5.00 »). */
export const arrondir = (valeur: string, decimales: number): string =>
  new Exact(valeur).toFixed(decimales, Decimal.ROUND_HALF_UP);

/** Part de `valeur` gagnée ou perdue par une variation en pourcentage : 110 après +10 % donne 10. */
export const partDeVariation = (valeur: string, pourcentage: string): string => {
  const facteur = new Exact(pourcentage).dividedBy(100).plus(1);
  return new Exact(valeur).minus(new Exact(valeur).dividedBy(facteur)).toFixed();
};

/** Vrai si le montant, strictement positif, tient sans arrondi dans une colonne DECIMAL(36,18). */
export function estMontantRegistre(valeur: string): boolean {
  const montant = new Exact(valeur);
  return montant.greaterThan(0) && montant.decimalPlaces() <= 18 && montant.lessThan('1e18');
}
