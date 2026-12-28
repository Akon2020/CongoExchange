import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Convertir } from '@/components/client/echanger/Convertir';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('client.echange.convertir');
  return { title: t('titre') };
}

// La crypto choisie se lit dans l'adresse, connue du navigateur seulement.
export default function PageConvertir() {
  return (
    <Suspense>
      <Convertir />
    </Suspense>
  );
}
