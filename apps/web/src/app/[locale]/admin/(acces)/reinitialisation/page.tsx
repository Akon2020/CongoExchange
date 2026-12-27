import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Reinitialisation } from '@/components/auth/Reinitialisation';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('authentification.reinitialisation');
  return { title: t('titre') };
}

export default function PageReinitialisationEquipe() {
  return <Reinitialisation espace="equipe" />;
}
