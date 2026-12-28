import type { Metadata } from 'next';
import { useTranslations } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { PageParcours } from '@/components/client/echanger/elements';
import { DetailOperation } from '@/components/client/operations/DetailOperation';

type Props = PageProps<'/[locale]/activite/[reference]'>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('client.operations');
  return { title: t('titreDetail') };
}

export default function PageOperation({ params }: Props) {
  const t = useTranslations('client.operations');
  return (
    <Suspense
      fallback={
        <PageParcours titre={t('titreDetail')} retour="/activite">
          {null}
        </PageParcours>
      }
    >
      <Detail params={params} />
    </Suspense>
  );
}

async function Detail({ params }: Pick<Props, 'params'>) {
  const { reference } = await params;
  return <DetailOperation reference={reference.toUpperCase()} />;
}
