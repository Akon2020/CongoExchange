'use client';

import { CaretDownIcon } from '@phosphor-icons/react/ssr';
import clsx from 'clsx';
import { useLocale, useTranslations } from 'next-intl';
import { usePathname, useRouter } from '@/i18n/navigation';
import { routing, type Langue } from '@/i18n/routing';

export function SelecteurLangue({ surNuit = false }: { surNuit?: boolean }) {
  const t = useTranslations('commun');
  const langue = useLocale();
  const chemin = usePathname();
  const routeur = useRouter();

  return (
    <div
      className={clsx(
        'relative inline-flex h-12 items-center rounded-full bureau:h-10',
        surNuit ? 'bg-white/12 text-white' : 'bg-surface-2 text-text-2',
      )}
    >
      <select
        aria-label={t('langue')}
        value={langue}
        onChange={(evenement) =>
          routeur.replace(chemin, { locale: evenement.target.value as Langue })
        }
        className="h-full cursor-pointer appearance-none rounded-full bg-transparent pr-9 pl-3.5 text-label uppercase"
      >
        {routing.locales.map((code) => (
          <option key={code} value={code} className="bg-bg-elevated text-text">
            {code.toUpperCase()}
          </option>
        ))}
      </select>
      <CaretDownIcon className="pointer-events-none absolute right-3.5 size-3.5" weight="bold" aria-hidden />
    </div>
  );
}
