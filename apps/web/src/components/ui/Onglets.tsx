'use client';

import clsx from 'clsx';
import { useId, useState, type KeyboardEvent, type ReactNode } from 'react';

interface Onglet {
  cle: string;
  libelle: string;
  /** Appelée seulement quand l'onglet est ouvert. */
  contenu: () => ReactNode;
}

const PAS: Record<string, 1 | -1> = { ArrowRight: 1, ArrowLeft: -1 };

/** Onglets au clavier : une tabulation pour entrer, les flèches pour changer. */
export function Onglets({ libelle, onglets }: { libelle: string; onglets: Onglet[] }) {
  const id = useId();
  const [ouvert, setOuvert] = useState(onglets[0]?.cle);
  const actif = onglets.find(({ cle }) => cle === ouvert) ?? onglets[0];

  const deplacer = (evenement: KeyboardEvent, rang: number) => {
    const pas = PAS[evenement.key];
    if (!pas) return;
    evenement.preventDefault();
    const suivant = onglets[(rang + pas + onglets.length) % onglets.length];
    if (!suivant) return;
    setOuvert(suivant.cle);
    document.getElementById(`${id}-${suivant.cle}`)?.focus();
  };

  return (
    <>
      <div
        role="tablist"
        aria-label={libelle}
        className="flex gap-5 overflow-x-auto border-b border-divider tablette:gap-6"
      >
        {onglets.map(({ cle, libelle: nom }, rang) => {
          const estActif = cle === actif?.cle;
          return (
            <button
              key={cle}
              type="button"
              role="tab"
              id={`${id}-${cle}`}
              aria-selected={estActif}
              aria-controls={`${id}-contenu`}
              tabIndex={estActif ? 0 : -1}
              onClick={() => setOuvert(cle)}
              onKeyDown={(evenement) => deplacer(evenement, rang)}
              className={clsx(
                'min-h-12 shrink-0 border-b-2 text-body-small font-semibold whitespace-nowrap -outline-offset-2 transition',
                estActif ? 'border-primary text-text' : 'border-transparent text-text-2',
              )}
            >
              {nom}
            </button>
          );
        })}
      </div>
      <div role="tabpanel" id={`${id}-contenu`} aria-labelledby={`${id}-${actif?.cle}`} className="pt-3">
        {actif?.contenu()}
      </div>
    </>
  );
}
