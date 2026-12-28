import type { TonEtiquette } from '@/components/ui/Etiquette';

const MINUTE = 60_000;

export const minutesDepuis = (iso: string, maintenant: Date) =>
  Math.max(0, Math.floor((maintenant.getTime() - new Date(iso).getTime()) / MINUTE));

/** Rouge au-delà du délai annoncé, orange dès le tiers de ce délai, comme sur la maquette. */
export function tonAttente(minutes: number, delaiCibleHeures: number): TonEtiquette {
  const cible = delaiCibleHeures * 60;
  if (minutes > cible) return 'danger';
  return minutes >= cible / 3 ? 'warning' : 'success';
}
