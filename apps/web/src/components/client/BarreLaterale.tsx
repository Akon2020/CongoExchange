'use client';

import type { Icon } from '@phosphor-icons/react';
import { HeadsetIcon } from '@phosphor-icons/react/ssr';
import clsx from 'clsx';
import { useTranslations } from 'next-intl';
import { BoutonTheme } from '@/components/commun/BoutonTheme';
import { LogoAccueil, Symbole } from '@/components/marque/Logo';
import { Link, usePathname } from '@/i18n/navigation';
import { estActif } from '@/lib/navigation';
import { BoutonEchanger } from './BoutonEchanger';
import { LIENS_CLIENT } from './liens';

const LIGNE =
  'flex h-12 items-center justify-center gap-3 rounded-md px-3.5 text-body font-medium transition bureau:h-11.5 bureau:justify-start';
const LIBELLE = 'sr-only bureau:not-sr-only';

function Lien({ href, libelle, icone: Icone }: { href: string; libelle: string; icone: Icon }) {
  const actif = estActif(usePathname(), href);
  return (
    <Link
      href={href}
      title={libelle}
      aria-current={actif ? 'page' : undefined}
      className={clsx(
        LIGNE,
        actif ? 'bg-primary-soft text-text dark:text-primary' : 'text-text-2 hover:bg-surface-2',
      )}
    >
      <Icone className="size-5 shrink-0" weight={actif ? 'fill' : 'regular'} aria-hidden />
      <span className={LIBELLE}>{libelle}</span>
    </Link>
  );
}

export function BarreLaterale() {
  const t = useTranslations('client.navigation');
  return (
    <aside className="fixed inset-y-0 left-0 z-20 hidden w-20 flex-col overflow-y-auto border-r bg-surface px-3.5 py-4.5 tablette:flex bureau:w-64 bureau:px-4 bureau:py-5">
      <LogoAccueil className="mb-7 hidden pl-2 bureau:flex" />
      <Symbole className="mx-auto mb-7 size-8.5 bureau:hidden" />
      <BoutonEchanger emplacement="barreLaterale" />
      <nav aria-label={t('libelle')} className="mt-4.5 flex flex-1 flex-col gap-1">
        {LIENS_CLIENT.map(({ cle, href, icone }) => (
          <Lien key={cle} href={href} libelle={t(cle)} icone={icone} />
        ))}
        <div className="mt-auto flex flex-col gap-1 bureau:border-t bureau:border-divider bureau:pt-4">
          <Lien href="/assistance" libelle={t('assistance')} icone={HeadsetIcon} />
          <BoutonTheme className={clsx(LIGNE, 'text-text-2 hover:bg-surface-2')} classeLibelle={LIBELLE} />
        </div>
      </nav>
    </aside>
  );
}
