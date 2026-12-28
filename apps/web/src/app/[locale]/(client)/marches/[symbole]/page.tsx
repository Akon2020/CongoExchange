import type { Metadata } from 'next';
import { Suspense } from 'react';
import { DetailMarche } from '@/components/client/marches/DetailMarche';

type Props = PageProps<'/[locale]/marches/[symbole]'>;

const lireSymbole = async ({ params }: Pick<Props, 'params'>) => (await params).symbole.toUpperCase();

export async function generateMetadata(props: Props): Promise<Metadata> {
  return { title: await lireSymbole(props) };
}

export default function PageMarche({ params }: Props) {
  return (
    <Suspense>
      <Detail params={params} />
    </Suspense>
  );
}

async function Detail(props: Pick<Props, 'params'>) {
  return <DetailMarche symbole={await lireSymbole(props)} />;
}
