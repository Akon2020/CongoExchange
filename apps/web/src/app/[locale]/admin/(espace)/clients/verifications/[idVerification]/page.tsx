import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { ExamenIdentite } from '@/components/admin/kyc/ExamenIdentite';

type Props = PageProps<'/[locale]/admin/clients/verifications/[idVerification]'>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin.kyc');
  return { title: t('examen') };
}

export default function PageExamenIdentite({ params }: Props) {
  return (
    <Suspense>
      <Examen params={params} />
    </Suspense>
  );
}

async function Examen({ params }: Pick<Props, 'params'>) {
  return <ExamenIdentite idVerification={(await params).idVerification} />;
}
