import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { DetailOrdre } from '@/components/admin/operations/DetailOrdre';

type Props = PageProps<'/[locale]/admin/operations/file-de-validation/[reference]'>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin.operations.ordres');
  return { title: t('detail') };
}

export default function PageDetailOrdre({ params }: Props) {
  return (
    <Suspense>
      <Ordre params={params} />
    </Suspense>
  );
}

async function Ordre({ params }: Pick<Props, 'params'>) {
  return <DetailOrdre reference={(await params).reference.toUpperCase()} />;
}
