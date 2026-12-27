import { useTranslation } from 'react-i18next';
import { operationStatus, type OperationStatus } from '@/theme';
import { Etiquette } from './Etiquette';
import {
  ArrowsClockwiseIcon,
  CheckCircleIcon,
  CircleDashedIcon,
  HourglassMediumIcon,
  PaperPlaneTiltIcon,
  ProhibitIcon,
  ShieldCheckIcon,
  XCircleIcon,
  type Icone,
} from './icones';

type NomIcone = (typeof operationStatus)[OperationStatus]['icon'];

const ICONES: Record<NomIcone, Icone> = {
  ArrowsClockwise: ArrowsClockwiseIcon,
  CheckCircle: CheckCircleIcon,
  CircleDashed: CircleDashedIcon,
  HourglassMedium: HourglassMediumIcon,
  PaperPlaneTilt: PaperPlaneTiltIcon,
  Prohibit: ProhibitIcon,
  ShieldCheck: ShieldCheckIcon,
  XCircle: XCircleIcon,
};

export function EtiquetteStatut({ statut }: { statut: OperationStatus }) {
  const { t } = useTranslation();
  const { icon, tone } = operationStatus[statut];
  return <Etiquette ton={tone} libelle={t(`statuts.${statut}`)} icone={ICONES[icon]} />;
}
