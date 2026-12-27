'use client';

import { DesktopIcon, MoonIcon, SunIcon } from '@phosphor-icons/react/ssr';
import { useTranslations } from 'next-intl';
import { useTheme } from '@/hooks/useTheme';

const ICONES = { system: DesktopIcon, light: SunIcon, dark: MoonIcon };

interface Props {
  className?: string;
  classeLibelle?: string;
}

export function BoutonTheme({ className, classeLibelle = 'sr-only' }: Props) {
  const t = useTranslations('theme');
  const { theme, passerAuSuivant } = useTheme();
  const Icone = ICONES[theme];
  return (
    <button type="button" onClick={passerAuSuivant} title={t('changer')} className={className}>
      <Icone className="size-5 shrink-0" aria-hidden />
      <span className={classeLibelle}>{t(theme)}</span>
    </button>
  );
}
