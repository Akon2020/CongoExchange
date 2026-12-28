import type { Icon } from '@phosphor-icons/react';
import clsx from 'clsx';

const TONS = {
  marque: 'bg-primary-soft text-text dark:text-primary',
  succes: 'bg-success-soft text-success',
  information: 'bg-info-soft text-info',
  attention: 'bg-warning-soft text-warning',
  erreur: 'bg-danger-soft text-danger',
  neutre: 'bg-surface-2 text-text-2',
};

interface Props {
  icone: Icon;
  ton?: keyof typeof TONS;
  className?: string;
}

/** Grande icône ronde en tête d'un écran ou d'une fenêtre. */
export function Pastille({ icone: Icone, ton = 'marque', className }: Props) {
  return (
    <span className={clsx('grid size-16 shrink-0 place-items-center rounded-full', TONS[ton], className)}>
      <Icone className="size-7.5" weight="fill" aria-hidden />
    </span>
  );
}
