import { Decimal } from 'decimal.js';

// 36 chiffres au plus en base : les calculs restent exacts.
const Exact = Decimal.clone({ precision: 60 });

/** Même valeur, sans zéros inutiles ni notation scientifique (« 10.000 » devient « 10 »). */
export const normaliserDecimal = (valeur: string): string => new Exact(valeur).toFixed();

export const estSuperieur = (a: string, b: string): boolean => new Exact(a).greaterThan(b);
