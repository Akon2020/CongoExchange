import type { Metadata } from 'next';
import { useTranslations } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { EnTeteClient } from '@/components/client/EnTeteClient';
import { DetailOperation } from '@/components/client/operations/DetailOperation';
import { ID_CONTENU } from '@/components/commun/EvitementContenu';

type Props = PageProps<'/[locale]/activite/[reference]'>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('client.operations');
  return { title: t('titreDetail') };
}

export default function PageOperation({ params }: Props) {
  const t = useTranslations('client.operations');
  return (
    <>
      <EnTeteClient titre={t('titreDetail')} retour="/activite" />
      <main id={ID_CONTENU} className="px-5 pt-1 tablette:p-6 bureau:px-8 bureau:py-7">
        <Suspense>
          <Detail params={params} />
        </Suspense>
      </main>
    </>
  );
}

async function Detail({ params }: Pick<Props, 'params'>) {
  const { reference } = await params;
  return <DetailOperation reference={reference.toUpperCase()} />;
}
