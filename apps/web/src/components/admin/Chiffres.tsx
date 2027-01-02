'use client';

import clsx from 'clsx';
import type { ReactNode } from 'react';
import { ErreurChargement } from '@/components/commun/ErreurChargement';
import { Carte } from '@/components/ui/Carte';
import { Squelette } from '@/components/ui/Etats';

const TONS = { neutre: 'text-text-2', succes: 'text-success', attention: 'text-warning', erreur: 'text-danger' };

export interface Chiffre {
  libelle: string;
  /** Absente pendant le chargement. */
  valeur: ReactNode;
  detail?: string;
  ton?: keyof typeof TONS;
}

interface Props {
  chiffres: Chiffre[];
  erreur: unknown;
  surNouvelEssai: () => unknown;
}

/** Chiffres clés en tête d'une page du back-office. */
export function Chiffres({ chiffres, erreur, surNouvelEssai }: Props) {
  if (erreur) {
    return (
      <Carte>
        <ErreurChargement erreur={erreur} surNouvelEssai={surNouvelEssai} />
      </Carte>
    );
  }
  return (
    <dl className="grid grid-cols-2 gap-3 tablette:gap-5 bureau:grid-cols-4">
      {chiffres.map(({ libelle, valeur, detail, ton = 'neutre' }) => (
        <div
          key={libelle}
          className="flex min-w-0 flex-col rounded-lg bg-surface p-4 shadow-1 tablette:p-6 dark:border dark:shadow-none"
        >
          <dt className="text-label text-text-2">{libelle}</dt>
          <dd className="mt-1 text-h2 tablette:text-h1">{valeur ?? <Squelette className="my-2 h-6 w-14" />}</dd>
          {detail && <dd className={clsx('mt-1 text-caption', TONS[ton])}>{detail}</dd>}
        </div>
      ))}
    </dl>
  );
}
