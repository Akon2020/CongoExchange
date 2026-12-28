import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { TableauDeBord } from '@/components/client/tableau/TableauDeBord';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('client.navigation');
  return { title: t('tableauDeBord') };
}

export default function PageTableauDeBord() {
  return <TableauDeBord />;
}
