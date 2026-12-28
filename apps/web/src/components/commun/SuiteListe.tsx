'use client';

import { useTranslations } from 'next-intl';
import { Bouton } from '@/components/ui/Bouton';

interface Props {
  liste: { hasNextPage: boolean; isFetchingNextPage: boolean; fetchNextPage: () => unknown };
}

/** Bouton qui ajoute la page suivante à une liste, absent quand tout est affiché. */
export function SuiteListe({ liste }: Props) {
  const t = useTranslations('commun');
  if (!liste.hasNextPage) return null;
  return (
    <div className="mt-4 text-center">
      <Bouton
        variante="secondaire"
        taille="compact"
        chargement={liste.isFetchingNextPage}
        onClick={() => void liste.fetchNextPage()}
      >
        {t('afficherPlus')}
      </Bouton>
    </div>
  );
}
