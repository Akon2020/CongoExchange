'use client';

import { useFormatter, useNow, useTranslations } from 'next-intl';

export function DateMotDePasse({ date }: { date: string | null }) {
  const t = useTranslations('securite');
  const format = useFormatter();
  const maintenant = useNow();
  return date ? t('modifieLe', { quand: format.relativeTime(new Date(date), maintenant) }) : t('jamaisModifie');
}
