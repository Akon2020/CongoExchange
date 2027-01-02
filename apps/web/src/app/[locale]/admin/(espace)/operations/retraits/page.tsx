import type { Metadata } from 'next';
import { useTranslations } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { AccesPermission } from '@/components/admin/AccesPermission';
import { EnTeteAdmin } from '@/components/admin/EnTeteAdmin';
import { Retraits } from '@/components/admin/operations/Retraits';
import { ID_CONTENU } from '@/components/commun/EvitementContenu';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin.navigation');
  return { title: t('retraits') };
}

export default function PageRetraits() {
  const t = useTranslations('admin.navigation');
  return (
    <>
      <EnTeteAdmin titre={t('retraits')} recherche="/admin/operations/retraits" />
      <main id={ID_CONTENU} className="px-5 pt-1 tablette:p-6 bureau:px-8 bureau:py-7">
        <AccesPermission permission="retraits.voir">
          <Suspense>
            <Retraits />
          </Suspense>
        </AccesPermission>
      </main>
    </>
  );
}
