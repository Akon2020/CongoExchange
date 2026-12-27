import { useTranslations } from 'next-intl';

export const ID_CONTENU = 'contenu';

export function EvitementContenu() {
  const t = useTranslations('commun');
  return (
    <a
      href={`#${ID_CONTENU}`}
      className="sr-only z-50 rounded-md bg-text px-4 py-3 text-label text-bg focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
    >
      {t('allerAuContenu')}
    </a>
  );
}
