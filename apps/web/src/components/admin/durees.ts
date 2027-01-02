import { useTranslations } from 'next-intl';
import type { TonEtiquette } from '@/components/ui/Etiquette';

const MINUTE = 60_000;

export const minutesDepuis = (iso: string, maintenant: Date) =>
  Math.max(0, Math.floor((maintenant.getTime() - new Date(iso).getTime()) / MINUTE));

/** Rouge au-delà du délai annoncé, orange dès le tiers de ce délai, comme sur la maquette. */
export function tonAttente(minutes: number, delaiCibleMinutes: number): TonEtiquette {
  if (minutes > delaiCibleMinutes) return 'danger';
  return minutes >= delaiCibleMinutes / 3 ? 'warning' : 'success';
}

/** Durée en minutes sous une heure, en heures au-delà. */
export function useDuree() {
  const t = useTranslations('admin.durees');
  return (minutes: number) =>
    minutes < 60 ? t('minutes', { nombre: minutes }) : t('heures', { nombre: Math.floor(minutes / 60) });
}
