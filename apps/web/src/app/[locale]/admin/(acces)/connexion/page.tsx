import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { ConnexionEquipe } from '@/components/auth/ConnexionEquipe';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin.acces');
  return { title: t('titre') };
}

export default function PageConnexionEquipe() {
  return <ConnexionEquipe />;
}
