import { MagnifyingGlassIcon } from '@phosphor-icons/react/ssr';
import type { ReactNode } from 'react';

export const classeBoutonRond =
  'size-12 place-items-center rounded-full bg-surface-2 transition hover:bg-surface-3 bureau:size-11';

interface Props {
  titre: string;
  avant?: ReactNode;
  children: ReactNode;
}

export function BarreHaute({ titre, avant, children }: Props) {
  return (
    <header className="flex h-16 items-center gap-4 px-5 tablette:h-19 tablette:border-b tablette:border-divider tablette:px-6 bureau:px-8">
      {avant}
      <h1 className="min-w-0 flex-1 truncate text-h3 tablette:text-h2 tablette:font-extrabold">{titre}</h1>
      <div className="flex items-center gap-2.5 tablette:gap-4">{children}</div>
    </header>
  );
}

export function FormulaireRecherche({ action, libelle }: { action: string; libelle: string }) {
  return (
    <form action={action} role="search" className="relative hidden bureau:block">
      <MagnifyingGlassIcon className="absolute top-3 left-3.5 size-5 text-text-3" aria-hidden />
      <input
        type="search"
        name="recherche"
        aria-label={libelle}
        placeholder={libelle}
        className="h-11 w-75 rounded-md bg-surface-2 pr-4 pl-10.5 text-body-small placeholder:text-text-3 [&::-webkit-search-cancel-button]:hidden"
      />
    </form>
  );
}
