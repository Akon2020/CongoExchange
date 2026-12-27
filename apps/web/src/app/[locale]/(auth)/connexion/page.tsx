import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Connexion } from '@/components/auth/Connexion';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('commun');
  return { title: t('seConnecter') };
}

export default function PageConnexion() {
  return <Connexion />;
}
