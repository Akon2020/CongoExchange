import type { Metadata } from 'next';
import { useTranslations } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { AccesPermission } from '@/components/admin/AccesPermission';
import { EnTeteAdmin } from '@/components/admin/EnTeteAdmin';
import { FicheClient } from '@/components/admin/clients/FicheClient';
import { ID_CONTENU } from '@/components/commun/EvitementContenu';

type Props = PageProps<'/[locale]/admin/clients/utilisateurs/[idUtilisateur]'>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin.clients');
  return { title: t('titreFiche') };
}

export default function PageFicheClient({ params }: Props) {
  const t = useTranslations('admin.clients');
  return (
    <>
      <EnTeteAdmin titre={t('titreFiche')} />
      <main id={ID_CONTENU} className="px-5 pt-1 tablette:p-6 bureau:px-8 bureau:py-7">
        <AccesPermission permission="clients.voir">
          <Suspense>
            <Detail params={params} />
          </Suspense>
        </AccesPermission>
      </main>
    </>
  );
}

async function Detail({ params }: Pick<Props, 'params'>) {
  const { idUtilisateur } = await params;
  return <FicheClient idUtilisateur={idUtilisateur} />;
}
