import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { OubliMotDePasse } from '@/components/auth/OubliMotDePasse';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('authentification.oubli');
  return { title: t('titre') };
}

export default function PageMotDePasseOublieEquipe() {
  return <OubliMotDePasse espace="equipe" />;
}
