import type { Icon } from '@phosphor-icons/react';
import { CheckCircleIcon, InfoIcon, WarningCircleIcon, WarningIcon } from '@phosphor-icons/react/ssr';
import clsx from 'clsx';
import type { ReactNode } from 'react';

type Ton = 'information' | 'attention' | 'erreur' | 'succes' | 'neutre';

const TONS: Record<Ton, { fond: string; couleur: string; icone: Icon }> = {
  information: { fond: 'bg-info-soft', couleur: 'text-info', icone: InfoIcon },
  attention: { fond: 'bg-warning-soft', couleur: 'text-warning', icone: WarningIcon },
  erreur: { fond: 'bg-danger-soft', couleur: 'text-danger', icone: WarningCircleIcon },
  succes: { fond: 'bg-success-soft', couleur: 'text-success', icone: CheckCircleIcon },
  neutre: { fond: 'bg-surface-2', couleur: 'text-text-2', icone: InfoIcon },
};

export function Bandeau({ ton = 'information', children }: { ton?: Ton; children: ReactNode }) {
  const { fond, couleur, icone: Icone } = TONS[ton];
  return (
    <div
      role={ton === 'erreur' ? 'alert' : 'status'}
      className={clsx('flex items-start gap-3 rounded-md px-4 py-3 text-body-small', fond)}
    >
      <Icone className={clsx('size-5 shrink-0', couleur)} weight="fill" aria-hidden />
      <div>{children}</div>
    </div>
  );
}
