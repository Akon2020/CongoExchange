import type { Icon } from '@phosphor-icons/react';
import {
  ArrowsClockwiseIcon,
  CheckCircleIcon,
  CircleDashedIcon,
  HourglassMediumIcon,
  PaperPlaneTiltIcon,
  ProhibitIcon,
  ShieldCheckIcon,
  XCircleIcon,
} from '@phosphor-icons/react/ssr';
import { useTranslations } from 'next-intl';
import { Etiquette, type TonEtiquette } from './Etiquette';

/** Icône et ton de chaque statut, conformes à `operationStatus` dans tokens.json (contrôlé par un test). */
export const STATUTS_OPERATION = {
  initie: { icone: CircleDashedIcon, ton: 'neutral' },
  enAttentePaiement: { icone: HourglassMediumIcon, ton: 'warning' },
  paiementDeclare: { icone: PaperPlaneTiltIcon, ton: 'info' },
  enVerification: { icone: ShieldCheckIcon, ton: 'info' },
  enTraitement: { icone: ArrowsClockwiseIcon, ton: 'info' },
  termine: { icone: CheckCircleIcon, ton: 'success' },
  confirme: { icone: CheckCircleIcon, ton: 'success' },
  echoue: { icone: XCircleIcon, ton: 'danger' },
  annule: { icone: ProhibitIcon, ton: 'muted' },
} satisfies Record<string, { icone: Icon; ton: TonEtiquette }>;

export type StatutOperation = keyof typeof STATUTS_OPERATION;

export function EtiquetteStatut({ statut }: { statut: StatutOperation }) {
  const t = useTranslations('statuts');
  const { icone, ton } = STATUTS_OPERATION[statut];
  return (
    <Etiquette icone={icone} ton={ton}>
      {t(statut)}
    </Etiquette>
  );
}
