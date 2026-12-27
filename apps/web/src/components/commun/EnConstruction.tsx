import { WrenchIcon } from '@phosphor-icons/react/ssr';
import { useTranslations } from 'next-intl';
import { EtatVide } from '@/components/ui/Etats';

/** Tient la place d'un écran tant que son module n'est pas développé. */
export function EnConstruction() {
  const t = useTranslations('commun.enConstruction');
  return <EtatVide icone={WrenchIcon} titre={t('titre')} texte={t('texte')} />;
}
