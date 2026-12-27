'use client';

import { ListIcon } from '@phosphor-icons/react/ssr';
import { useTranslations } from 'next-intl';
import { Suspense, useState } from 'react';
import { classeBoutonRond } from '@/components/commun/BarreHaute';
import { Feuille } from '@/components/ui/Feuille';
import { NavigationAdmin } from './NavigationAdmin';

export function MenuAdmin() {
  const t = useTranslations('commun');
  const [ouvert, setOuvert] = useState(false);
  const fermer = () => setOuvert(false);
  return (
    <div className="tablette:hidden">
      <button
        type="button"
        onClick={() => setOuvert(true)}
        aria-label={t('ouvrirMenu')}
        className={`${classeBoutonRond} grid`}
      >
        <ListIcon className="size-5" weight="bold" aria-hidden />
      </button>
      <Feuille ouverte={ouvert} surFermeture={fermer} titre={t('menu')} position="gauche">
        <Suspense>
          <NavigationAdmin surNavigation={fermer} />
        </Suspense>
      </Feuille>
    </div>
  );
}
