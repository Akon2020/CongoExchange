import { CaretRightIcon } from '@phosphor-icons/react/ssr';
import clsx from 'clsx';
import { useTranslations } from 'next-intl';
import type { ComponentProps, ReactNode } from 'react';
import { Link } from '@/i18n/navigation';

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

/** Titre d'une carte, avec un lien vers la liste complète. */
export function EnTeteCarte({ titre, lien, children }: { titre: string; lien?: string; children?: ReactNode }) {
  const t = useTranslations('commun');
  return (
    <div className="mb-2 flex min-h-8 items-center justify-between gap-4">
      <h2 className="text-h3">{titre}</h2>
      {lien && (
        <Link href={lien} className="flex min-h-8 items-center gap-1.5 text-label text-text-2">
          {t('toutVoir')}
          <span className="sr-only">: {titre}</span>
          <CaretRightIcon className="size-3.5" weight="bold" aria-hidden />
        </Link>
      )}
      {children}
    </div>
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
