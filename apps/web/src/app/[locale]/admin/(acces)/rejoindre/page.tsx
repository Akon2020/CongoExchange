import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Rejoindre } from '@/components/auth/Rejoindre';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin.rejoindre');
  return { title: t('titre') };
}

export default function PageRejoindre() {
  return <Rejoindre />;
}
