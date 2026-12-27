import type { Metadata } from 'next';
import { useTranslations } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { RemplacementApplication } from '@/components/admin/profil/RemplacementApplication';
import { EnTeteAdmin } from '@/components/admin/EnTeteAdmin';
import { ID_CONTENU } from '@/components/commun/EvitementContenu';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin.profil');
  return { title: t('titreTotp') };
}

export default function PageRemplacement() {
  const t = useTranslations('admin.profil');
  return (
    <>
      <EnTeteAdmin titre={t('titreTotp')} />
      <main id={ID_CONTENU} className="px-5 pt-1 tablette:p-6 bureau:px-8 bureau:py-7">
        <RemplacementApplication />
      </main>
    </>
  );
}
