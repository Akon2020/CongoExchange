import type { Icon } from '@phosphor-icons/react';
import clsx from 'clsx';
import type { ReactNode } from 'react';

export type TonEtiquette = 'neutral' | 'muted' | 'info' | 'warning' | 'success' | 'danger' | 'primary';

const TONS: Record<TonEtiquette, string> = {
  neutral: 'bg-surface-2 text-text-2',
  // `text3` sur `surface2` reste juste sous le contraste AA (4,497 pour 4,5).
  muted: 'bg-surface-2 text-text-2',
  info: 'bg-info-soft text-info',
  warning: 'bg-warning-soft text-warning',
  success: 'bg-success-soft text-success',
  danger: 'bg-danger-soft text-danger',
  primary: 'bg-primary-soft text-text dark:text-primary',
};

interface Props {
  ton?: TonEtiquette;
  icone?: Icon;
  children: ReactNode;
}

export function Etiquette({ ton = 'neutral', icone: Icone, children }: Props) {
  return (
    <span
      className={clsx(
        'inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-1 text-caption font-bold whitespace-nowrap',
        TONS[ton],
      )}
    >
      {Icone && <Icone className="size-3.5" weight="fill" aria-hidden />}
      {children}
    </span>
  );
}
