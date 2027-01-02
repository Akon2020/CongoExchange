'use client';

import { useNow, useTranslations } from 'next-intl';
import { Etiquette } from '@/components/ui/Etiquette';
import { minutesDepuis, tonAttente, useDuree } from './durees';

/** Temps écoulé depuis une date, coloré selon le délai cible quand il y en a un. */
export function Attente({ depuis, cibleMinutes }: { depuis: string; cibleMinutes?: number }) {
  const t = useTranslations('admin.durees');
  const formaterDuree = useDuree();
  const minutes = minutesDepuis(depuis, useNow({ updateInterval: 60_000 }));
  return (
    <Etiquette ton={cibleMinutes === undefined ? 'neutral' : tonAttente(minutes, cibleMinutes)}>
      <span className="sr-only">{t('attente')}</span>
      {formaterDuree(minutes)}
    </Etiquette>
  );
}
