import type { ReactNode } from 'react';

/** Libellé et valeur face à face, à placer dans un `dl`. */
export function LigneDetail({ libelle, children }: { libelle: string; children: ReactNode }) {
  return (
    <div className="flex min-h-11 items-center justify-between gap-4 border-b border-divider py-2.5 text-body-small last:border-b-0">
      <dt className="text-text-2">{libelle}</dt>
      <dd className="min-w-0 text-right font-semibold break-words">{children}</dd>
    </div>
  );
}
