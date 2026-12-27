import type { Metadata } from 'next';
import { ID_CONTENU } from '@/components/commun/EvitementContenu';
import { PanneauMarque } from '@/components/commun/PanneauMarque';
import { SelecteurLangue } from '@/components/commun/SelecteurLangue';
import { LogoAccueil } from '@/components/marque/Logo';

export const metadata: Metadata = { robots: { index: false } };

export default function GabaritAuthentification({ children }: LayoutProps<'/[locale]'>) {
  return (
    <div className="grid min-h-dvh bureau:grid-cols-2">
      <PanneauMarque />
      <div className="mx-auto flex w-full max-w-115 flex-col px-5 pt-7 pb-10 bureau:justify-center">
        <header className="mb-7 flex items-center justify-between bureau:hidden">
          <LogoAccueil />
          <SelecteurLangue />
        </header>
        <main id={ID_CONTENU}>{children}</main>
      </div>
    </div>
  );
}
