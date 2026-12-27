import {
  ArrowsLeftRightIcon,
  ChartLineUpIcon,
  ClockCounterClockwiseIcon,
  ArrowLineDownIcon,
  GiftIcon,
  HandCoinsIcon,
  PaperPlaneTiltIcon,
  ShoppingCartIcon,
  SquaresFourIcon,
  ArrowLineUpIcon,
  UserIcon,
  WalletIcon,
} from '@phosphor-icons/react/ssr';

export const LIENS_CLIENT = [
  { cle: 'tableauDeBord', href: '/tableau-de-bord', icone: SquaresFourIcon },
  { cle: 'marches', href: '/marches', icone: ChartLineUpIcon },
  { cle: 'portefeuille', href: '/portefeuille', icone: WalletIcon },
  { cle: 'activite', href: '/activite', icone: ClockCounterClockwiseIcon },
  { cle: 'parrainage', href: '/parrainage', icone: GiftIcon },
  { cle: 'profil', href: '/profil', icone: UserIcon },
] as const;

export const ACTIONS_ECHANGER = [
  { cle: 'acheter', href: '/acheter', icone: ShoppingCartIcon },
  { cle: 'vendre', href: '/vendre', icone: HandCoinsIcon },
  { cle: 'convertir', href: '/convertir', icone: ArrowsLeftRightIcon },
  { cle: 'envoyer', href: '/envoyer', icone: PaperPlaneTiltIcon },
  { cle: 'deposer', href: '/deposer', icone: ArrowLineDownIcon },
  { cle: 'retirer', href: '/retirer', icone: ArrowLineUpIcon },
] as const;
