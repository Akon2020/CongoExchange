import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Suspense } from 'react';
import { Retirer } from '@/components/client/echanger/Retirer';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('client.echange.retirer');
  return { title: t('titreSeul') };
}

// La crypto choisie se lit dans l'adresse, connue du navigateur seulement.
export default function PageRetirer() {
  return (
    <Suspense>
      <Retirer />
    </Suspense>
  );
}
