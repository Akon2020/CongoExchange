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
import clsx from 'clsx';
import { useTranslations } from 'next-intl';

type Ton = 'neutral' | 'muted' | 'info' | 'warning' | 'success' | 'danger';

const TONS: Record<Ton, string> = {
  neutral: 'bg-surface-2 text-text-2',
  // `text3` sur `surface2` reste juste sous le contraste AA (4,497 pour 4,5).
  muted: 'bg-surface-2 text-text-2',
  info: 'bg-info-soft text-info',
  warning: 'bg-warning-soft text-warning',
  success: 'bg-success-soft text-success',
  danger: 'bg-danger-soft text-danger',
};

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
} satisfies Record<string, { icone: Icon; ton: Ton }>;

export type StatutOperation = keyof typeof STATUTS_OPERATION;

export function EtiquetteStatut({ statut }: { statut: StatutOperation }) {
  const t = useTranslations('statuts');
  const { icone: Icone, ton } = STATUTS_OPERATION[statut];
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-caption font-bold whitespace-nowrap',
        TONS[ton],
      )}
    >
      <Icone className="size-3.5" weight="fill" aria-hidden />
      {t(statut)}
    </span>
  );
}
