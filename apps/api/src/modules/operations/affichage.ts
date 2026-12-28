import { normaliserDecimal } from '../../lib/argent';
import { DEVISE_ORDRES } from './calculs';

/** Nombre pour un email ou un libellé : 2 décimales pour une devise, jusqu'à 8 pour une crypto. */
export function ecrireNombre(montant: string, unite: string, langue: string): string {
  return new Intl.NumberFormat(langue, {
    minimumFractionDigits: 2,
    maximumFractionDigits: unite === DEVISE_ORDRES ? 2 : 8,
  }).format(normaliserDecimal(montant) as `${number}`);
}

/** Montant dans un libellé du back-office, en français. */
export const ecrireMontant = (montant: string, unite: string): string => `${ecrireNombre(montant, unite, 'fr')} ${unite}`;
