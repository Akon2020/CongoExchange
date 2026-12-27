'use client';

import { EyeIcon, EyeSlashIcon, LockSimpleIcon } from '@phosphor-icons/react/ssr';
import { useTranslations } from 'next-intl';
import { useState, type ComponentProps } from 'react';
import { Champ } from './Champ';

type Props = Omit<ComponentProps<typeof Champ>, 'type' | 'icone' | 'avant' | 'apres'>;

export function ChampMotDePasse(props: Props) {
  const t = useTranslations('motDePasse');
  const [visible, setVisible] = useState(false);
  const Icone = visible ? EyeSlashIcon : EyeIcon;
  return (
    <Champ
      {...props}
      type={visible ? 'text' : 'password'}
      icone={LockSimpleIcon}
      autoCapitalize="none"
      spellCheck={false}
      apres={
        <button
          type="button"
          onClick={() => setVisible(!visible)}
          aria-label={visible ? t('masquer') : t('afficher')}
          className="-mr-3 grid size-12 shrink-0 place-items-center rounded-full text-text-2"
        >
          <Icone className="size-5" aria-hidden />
        </button>
      }
    />
  );
}
