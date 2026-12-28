import clsx from 'clsx';
import { useLocale } from 'next-intl';
import { ajusterDecimal, formaterVariation } from '@/lib/format';

/** Couleur d'un montant ou d'une variation : vert en hausse, rouge en baisse, neutre à zéro. */
export function tonVariation(valeur: string): string {
  const arrondie = ajusterDecimal(valeur, 2);
  if (arrondie === '0') return 'text-text-2';
  return arrondie.startsWith('-') ? 'text-danger' : 'text-success';
}

export function Variation({ valeur, className }: { valeur: string | null; className?: string }) {
  const langue = useLocale();
  if (valeur === null) return null;
  return <span className={clsx(tonVariation(valeur), className)}>{formaterVariation(valeur, langue)}</span>;
}
