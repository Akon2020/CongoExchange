import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Vendre } from '@/components/client/echanger/Vendre';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('client.echange.vendre');
  return { title: t('titre') };
}

// La crypto choisie se lit dans l'adresse, connue du navigateur seulement.
export default function PageVendre() {
  return (
    <Suspense>
      <Vendre />
    </Suspense>
  );
}
