import type { Metadata } from 'next';
import { useTranslations } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { EnTeteClient } from '@/components/client/EnTeteClient';
import { Marches } from '@/components/client/marches/Marches';
import { ID_CONTENU } from '@/components/commun/EvitementContenu';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('client.navigation');
  return { title: t('marches') };
}

export default function PageMarches() {
  const t = useTranslations('client.navigation');
  return (
    <>
      <EnTeteClient titre={t('marches')} />
      <main id={ID_CONTENU} className="px-5 pt-1 tablette:p-6 bureau:px-8 bureau:py-7">
        <Marches />
      </main>
    </>
  );
}
