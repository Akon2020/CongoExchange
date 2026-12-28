import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Acheter } from '@/components/client/echanger/Acheter';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('client.echange.acheter');
  return { title: t('titre') };
}

// La crypto choisie se lit dans l'adresse, connue du navigateur seulement.
export default function PageAcheter() {
  return (
    <Suspense>
      <Acheter />
    </Suspense>
  );
}
