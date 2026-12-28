'use client';

import { StarIcon } from '@phosphor-icons/react/ssr';
import clsx from 'clsx';
import { useTranslations } from 'next-intl';
import { useFavoris } from '@/hooks/useActifs';

export function BoutonFavori({ symbole, nom, rond = false }: { symbole: string; nom: string; rond?: boolean }) {
  const t = useTranslations('client.marches');
  const { favoris, basculer } = useFavoris();
  const estFavori = favoris?.includes(symbole) ?? false;
  return (
    <button
      type="button"
      aria-pressed={estFavori}
      aria-label={t('favori', { nom })}
      disabled={!favoris}
      onClick={() => basculer(symbole)}
      className={clsx(
        'relative z-1 grid size-12 shrink-0 place-items-center rounded-full transition active:scale-97',
        rond ? 'bg-surface-2' : 'bureau:size-10',
      )}
    >
      <StarIcon
        className={clsx('size-5', estFavori ? 'text-primary' : 'text-text-3')}
        weight={estFavori ? 'fill' : 'regular'}
        aria-hidden
      />
    </button>
  );
}
