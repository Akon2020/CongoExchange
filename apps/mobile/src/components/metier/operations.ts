import { router } from 'expo-router';
import {
  ArrowLineDownIcon,
  ArrowLineUpIcon,
  ArrowsLeftRightIcon,
  HandCoinsIcon,
  PaperPlaneTiltIcon,
  ShoppingCartIcon,
} from '@/components/ui/icones';
import { useMaintenance } from '@/features/configuration/useParametres';
import { useEnLigne } from '@/services/reseau';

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

export const ouvrirOperation = (operation: CleOperation, crypto?: string) =>
  router.push({ pathname: '/echanger/[operation]', params: { operation, ...(crypto && { crypto }) } });

/** Hors connexion ou pendant une maintenance, aucune opération ne peut commencer. */
export function useOperationsOuvertes(): boolean {
  const enLigne = useEnLigne();
  const maintenance = useMaintenance();
  return enLigne && maintenance?.type !== 'enCours';
}
