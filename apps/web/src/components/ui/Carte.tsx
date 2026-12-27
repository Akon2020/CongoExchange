import clsx from 'clsx';
import type { ComponentProps, ReactNode } from 'react';

export function Carte({ className, ...props }: ComponentProps<'section'>) {
  return (
    <section
      {...props}
      className={clsx(
        'rounded-lg bg-surface p-4 shadow-1 tablette:p-6 dark:border dark:shadow-none',
        className,
      )}
    />
  );
}

interface PropsLigne {
  visuel?: ReactNode;
  titre: string;
  detail?: ReactNode;
  fin?: ReactNode;
}

/** Ligne d'une liste, à placer dans un `ul`. */
export function LigneListe({ visuel, titre, detail, fin }: PropsLigne) {
  return (
    <li className="flex min-h-16 items-center gap-3 border-b border-divider py-2.5 last:border-b-0">
      {visuel}
      <div className="min-w-0 flex-1">
        <p className="text-body font-semibold">{titre}</p>
        {detail && <p className="text-caption font-normal text-text-3">{detail}</p>}
      </div>
      {fin && <div className="flex flex-col items-end gap-1 text-right">{fin}</div>}
    </li>
  );
}
