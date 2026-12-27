'use client';

import type { Icon } from '@phosphor-icons/react';
import { ChartLineUpIcon, HouseIcon, UserIcon, WalletIcon } from '@phosphor-icons/react/ssr';
import clsx from 'clsx';
import { useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/navigation';
import { estActif } from '@/lib/navigation';
import { BoutonEchanger } from './BoutonEchanger';

function Lien({ href, libelle, icone: Icone }: { href: string; libelle: string; icone: Icon }) {
  const actif = estActif(usePathname(), href);
  return (
    <Link
      href={href}
      aria-current={actif ? 'page' : undefined}
      className={clsx(
        'flex flex-col items-center justify-center gap-1 text-overline font-semibold tracking-normal',
        actif ? 'text-text' : 'text-text-3',
      )}
    >
      <span
        className={clsx(
          'grid h-8 w-13 place-items-center rounded-full transition',
          actif && 'bg-primary-soft dark:text-primary',
        )}
      >
        <Icone className="size-5.5" weight={actif ? 'fill' : 'regular'} aria-hidden />
      </span>
      {libelle}
    </Link>
  );
}

export function BarreBas() {
  const t = useTranslations('client.navigation');
  return (
    <nav
      aria-label={t('libelle')}
      className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-20 grid h-18 grid-cols-5 rounded-xl bg-nav-background py-2 shadow-2 backdrop-blur-md tablette:hidden dark:border"
    >
      <Lien href="/tableau-de-bord" libelle={t('accueil')} icone={HouseIcon} />
      <Lien href="/marches" libelle={t('marches')} icone={ChartLineUpIcon} />
      <BoutonEchanger emplacement="barreBas" />
      <Lien href="/portefeuille" libelle={t('portefeuille')} icone={WalletIcon} />
      <Lien href="/profil" libelle={t('profil')} icone={UserIcon} />
    </nav>
  );
}
