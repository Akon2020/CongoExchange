import type { ComponentProps, ReactNode } from 'react';
import { ID_CONTENU } from '@/components/commun/EvitementContenu';
import { PanneauMarque } from '@/components/commun/PanneauMarque';
import { SelecteurLangue } from '@/components/commun/SelecteurLangue';
import { LogoAccueil } from '@/components/marque/Logo';

interface Props {
  panneau?: ComponentProps<typeof PanneauMarque>;
  children: ReactNode;
}

/** Deux colonnes sur grand écran : la marque, dont le texte suit l'étape, et le formulaire. */
export function CadreAuth({ panneau, children }: Props) {
  return (
    <div className="grid min-h-dvh bureau:grid-cols-2">
      <PanneauMarque {...panneau} />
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
