'use client';

import { CheckIcon, CopyIcon } from '@phosphor-icons/react/ssr';
import { useTranslations } from 'next-intl';
import type { ComponentProps } from 'react';
import { useCopie } from '@/hooks/useCopie';
import { Bouton } from './Bouton';

type Props = Omit<ComponentProps<typeof Bouton>, 'onClick'> & { texte: string; libelle?: string };

export function BoutonCopier({ texte, libelle, ...props }: Props) {
  const t = useTranslations('commun');
  const { copie, copier } = useCopie();
  const Icone = copie ? CheckIcon : CopyIcon;
  return (
    <Bouton variante="secondaire" taille="compact" {...props} onClick={() => void copier(texte)}>
      <Icone className="size-4.5" weight="bold" aria-hidden />
      <span aria-live="polite">{copie ? t('copie') : (libelle ?? t('copier'))}</span>
    </Bouton>
  );
}
