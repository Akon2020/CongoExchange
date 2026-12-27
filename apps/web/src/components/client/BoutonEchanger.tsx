'use client';

import { ArrowsLeftRightIcon } from '@phosphor-icons/react/ssr';
import clsx from 'clsx';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Feuille } from '@/components/ui/Feuille';
import { Link } from '@/i18n/navigation';
import { ACTIONS_ECHANGER } from './liens';

/** Ouvre le choix entre les six opérations. */
export function BoutonEchanger({ emplacement }: { emplacement: 'barreLaterale' | 'barreBas' }) {
  const t = useTranslations('client.echanger');
  const [ouverte, setOuverte] = useState(false);
  const fermer = () => setOuverte(false);

  return (
    <>
      {emplacement === 'barreLaterale' ? (
        <button
          type="button"
          onClick={() => setOuverte(true)}
          className="flex h-12 items-center justify-center gap-2.5 rounded-md bg-primary text-body font-bold text-on-primary transition active:scale-97 active:bg-primary-pressed"
        >
          <ArrowsLeftRightIcon className="size-5" weight="bold" aria-hidden />
          <span className="sr-only bureau:not-sr-only">{t('bouton')}</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOuverte(true)}
          className="flex flex-col items-center justify-end gap-1.5 text-overline tracking-normal text-text"
        >
          <span className="-mt-8 grid size-14 place-items-center rounded-lg border-4 border-bg bg-primary text-on-primary shadow-[0_6px_20px] shadow-primary/40 box-content">
            <ArrowsLeftRightIcon className="size-6" weight="bold" aria-hidden />
          </span>
          {t('bouton')}
        </button>
      )}
      <Feuille ouverte={ouverte} surFermeture={fermer} titre={t('titre')}>
        <ul className="grid grid-cols-2 gap-3">
          {ACTIONS_ECHANGER.map(({ cle, href, icone: Icone }, i) => (
            <li key={cle}>
              <Link
                href={href}
                onClick={fermer}
                className={clsx(
                  'flex h-full flex-col rounded-lg border p-4 transition hover:border-primary',
                  i === 0 ? 'border-primary' : 'border-divider',
                )}
              >
                <span
                  className={clsx(
                    'mb-4 grid size-11 place-items-center rounded-md',
                    i === 0 ? 'bg-primary text-on-primary' : 'bg-surface-2',
                  )}
                >
                  <Icone className="size-5.5" aria-hidden />
                </span>
                <span className="text-subtitle">{t(`${cle}.titre`)}</span>
                <span className="text-label font-normal text-text-3">{t(`${cle}.texte`)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Feuille>
    </>
  );
}
