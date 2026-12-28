import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Envoyer } from '@/components/client/echanger/Envoyer';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('client.echange.envoyer');
  return { title: t('titre') };
}

// La crypto choisie se lit dans l'adresse, connue du navigateur seulement.
export default function PageEnvoyer() {
  return (
    <Suspense>
      <Envoyer />
    </Suspense>
  );
}
