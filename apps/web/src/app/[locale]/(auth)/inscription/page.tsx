import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Inscription } from '@/components/auth/Inscription';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('commun');
  return { title: t('creerCompte') };
}

export default function PageInscription() {
  return <Inscription />;
}
