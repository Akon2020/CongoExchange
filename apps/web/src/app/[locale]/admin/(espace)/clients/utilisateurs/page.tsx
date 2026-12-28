import type { Metadata } from 'next';
import { useTranslations } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { AccesPermission } from '@/components/admin/AccesPermission';
import { ListeClients } from '@/components/admin/clients/ListeClients';
import { EnTeteAdmin } from '@/components/admin/EnTeteAdmin';
import { ID_CONTENU } from '@/components/commun/EvitementContenu';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin.navigation');
  return { title: t('utilisateurs') };
}

export default function PageClients() {
  const t = useTranslations('admin.navigation');
  return (
    <>
      <EnTeteAdmin titre={t('utilisateurs')} />
      <main id={ID_CONTENU} className="px-5 pt-1 tablette:p-6 bureau:px-8 bureau:py-7">
        <AccesPermission permission="clients.voir">
          <Suspense>
            <ListeClients />
          </Suspense>
        </AccesPermission>
      </main>
    </>
  );
}
