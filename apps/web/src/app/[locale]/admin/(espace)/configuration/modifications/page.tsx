import type { Metadata } from 'next';
import { useTranslations } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { AccesPermission } from '@/components/admin/AccesPermission';
import { EnTeteAdmin } from '@/components/admin/EnTeteAdmin';
import { ID_CONTENU } from '@/components/commun/EvitementContenu';
import { Modifications } from '@/components/configuration/Modifications';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin.navigation');
  return { title: t('modifications') };
}

export default function PageModifications() {
  const t = useTranslations('admin.navigation');
  return (
    <>
      <EnTeteAdmin titre={t('modifications')} />
      <main id={ID_CONTENU} className="px-5 pt-1 tablette:p-6 bureau:px-8 bureau:py-7">
        <AccesPermission permission="configuration.voir">
          <Modifications />
        </AccesPermission>
      </main>
    </>
  );
}
