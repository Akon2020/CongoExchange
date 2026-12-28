import type { Icon } from '@phosphor-icons/react';
import { CaretDownIcon } from '@phosphor-icons/react/ssr';
import clsx from 'clsx';
import type { ComponentProps } from 'react';

type Props = Omit<ComponentProps<'select'>, 'className'> & {
  icone?: Icon;
  /** Posé sur une carte, et non sur le fond de la page. */
  surCarte?: boolean;
};

/** Liste de choix en forme de pastille, à nommer avec `aria-label`. */
export function Filtre({ icone: Icone, surCarte = false, ...props }: Props) {
  return (
    <div className="relative max-w-full text-text-2">
      {Icone && (
        <Icone className="pointer-events-none absolute top-1/2 left-4 size-4 -translate-y-1/2" aria-hidden />
      )}
      <select
        {...props}
        className={clsx(
          'max-w-full cursor-pointer appearance-none truncate rounded-full pr-10 text-label',
          surCarte ? 'h-9 bg-surface-2' : 'h-12 bg-surface text-text shadow-1 bureau:h-10 dark:border dark:shadow-none',
          Icone ? 'pl-10' : 'pl-4',
        )}
      />
      <CaretDownIcon
        className="pointer-events-none absolute top-1/2 right-4 size-3.5 -translate-y-1/2"
        weight="bold"
        aria-hidden
      />
    </div>
  );
}
