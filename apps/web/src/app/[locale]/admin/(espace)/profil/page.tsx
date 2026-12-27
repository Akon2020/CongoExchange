import type { Metadata } from 'next';
import { useTranslations } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { MonProfil } from '@/components/admin/profil/MonProfil';
import { EnTeteAdmin } from '@/components/admin/EnTeteAdmin';
import { ID_CONTENU } from '@/components/commun/EvitementContenu';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin.navigation');
  return { title: t('monProfil') };
}

export default function PageMonProfil() {
  const t = useTranslations('admin.navigation');
  return (
    <>
      <EnTeteAdmin titre={t('monProfil')} />
      <main id={ID_CONTENU} className="px-5 pt-1 tablette:p-6 bureau:px-8 bureau:py-7">
        <MonProfil />
      </main>
    </>
  );
}
