import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ID_CONTENU } from '@/components/commun/EvitementContenu';
import { Galerie } from './Galerie';

export const metadata: Metadata = { title: 'Composants', robots: { index: false } };

/** Outil interne : compare les composants aux planches 05 et 06 du design system. */
export default function PageComposants() {
  if (process.env.GALERIE_COMPOSANTS !== 'true') notFound();
  return (
    <main id={ID_CONTENU} className="mx-auto max-w-2xl p-6">
      <h1 className="mb-6 text-h1">Composants et leurs états</h1>
      <Galerie />
    </main>
  );
}
