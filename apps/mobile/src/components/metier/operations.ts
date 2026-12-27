import {
  ArrowLineDownIcon,
  ArrowLineUpIcon,
  ArrowsLeftRightIcon,
  HandCoinsIcon,
  PaperPlaneTiltIcon,
  ShoppingCartIcon,
} from '@/components/ui/icones';

/** Les six opérations de la feuille « Échanger », dans l'ordre des maquettes. */
export const OPERATIONS = [
  { cle: 'acheter', icone: ShoppingCartIcon },
  { cle: 'vendre', icone: HandCoinsIcon },
  { cle: 'convertir', icone: ArrowsLeftRightIcon },
  { cle: 'envoyer', icone: PaperPlaneTiltIcon },
  { cle: 'deposer', icone: ArrowLineDownIcon },
  { cle: 'retirer', icone: ArrowLineUpIcon },
] as const;

export type CleOperation = (typeof OPERATIONS)[number]['cle'];
