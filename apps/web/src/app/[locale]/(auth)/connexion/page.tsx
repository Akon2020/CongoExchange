import type { Metadata } from 'next';
import { useTranslations } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { EnConstruction } from '@/components/commun/EnConstruction';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('commun');
  return { title: t('seConnecter') };
}

export default function PageConnexion() {
  const t = useTranslations('authentification.connexion');
  return (
    <>
      <h1 className="text-h1">{t('titre')}</h1>
      <p className="mt-2 text-body text-text-2">{t('texte')}</p>
      <EnConstruction />
    </>
  );
}
