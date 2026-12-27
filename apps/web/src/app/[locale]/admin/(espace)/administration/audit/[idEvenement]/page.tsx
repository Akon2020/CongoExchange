import type { Metadata } from 'next';
import { useTranslations } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { AccesPermission } from '@/components/admin/AccesPermission';
import { EnTeteAdmin } from '@/components/admin/EnTeteAdmin';
import { DetailAudit } from '@/components/audit/DetailAudit';
import { ID_CONTENU } from '@/components/commun/EvitementContenu';

type Props = PageProps<'/[locale]/admin/administration/audit/[idEvenement]'>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin.audit');
  return { title: t('titreDetail') };
}

export default function PageDetailAudit({ params }: Props) {
  const t = useTranslations('admin.audit');
  return (
    <>
      <EnTeteAdmin titre={t('titreDetail')} />
      <main id={ID_CONTENU} className="px-5 pt-1 tablette:p-6 bureau:px-8 bureau:py-7">
        <AccesPermission permission="audit.voir">
          <Suspense>
            <Detail params={params} />
          </Suspense>
        </AccesPermission>
      </main>
    </>
  );
}

async function Detail({ params }: Pick<Props, 'params'>) {
  const { idEvenement } = await params;
  return <DetailAudit idEvenement={idEvenement} />;
}
