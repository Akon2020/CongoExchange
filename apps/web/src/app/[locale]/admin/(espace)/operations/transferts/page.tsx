import type { Metadata } from 'next';
import { useTranslations } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { AccesPermission } from '@/components/admin/AccesPermission';
import { EnTeteAdmin } from '@/components/admin/EnTeteAdmin';
import { Transferts } from '@/components/admin/operations/Transferts';
import { ID_CONTENU } from '@/components/commun/EvitementContenu';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin.navigation');
  return { title: t('transferts') };
}

export default function PageTransferts() {
  const t = useTranslations('admin.navigation');
  return (
    <>
      <EnTeteAdmin titre={t('transferts')} recherche="/admin/operations/transferts" />
      <main id={ID_CONTENU} className="px-5 pt-1 tablette:p-6 bureau:px-8 bureau:py-7">
        <AccesPermission permission="envois.voir">
          <Suspense>
            <Transferts />
          </Suspense>
        </AccesPermission>
      </main>
    </>
  );
}
