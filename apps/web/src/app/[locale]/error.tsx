'use client';

import { WarningCircleIcon } from '@phosphor-icons/react/ssr';
import { useTranslations } from 'next-intl';
import { ID_CONTENU } from '@/components/commun/EvitementContenu';
import { Bouton } from '@/components/ui/Bouton';
import { EtatVide } from '@/components/ui/Etats';

export default function PageErreur({ reset }: { error: Error; reset: () => void }) {
  const t = useTranslations('erreurs.inattendue');
  return (
    <main id={ID_CONTENU} className="grid min-h-dvh place-items-center">
      <EtatVide
        icone={WarningCircleIcon}
        titre={t('titre')}
        texte={t('texte')}
        action={<Bouton onClick={reset}>{t('reessayer')}</Bouton>}
      />
    </main>
  );
}
