'use client';

import clsx from 'clsx';
import { useId, useState } from 'react';

const LONGUEUR = 6;

interface Props {
  libelle: string;
  valeur: string;
  surChangement: (valeur: string) => void;
  erreur?: string;
  autoFocus?: boolean;
}

/** Un seul champ derrière six cases : le collage, la saisie automatique et les lecteurs d'écran restent natifs. */
export function SaisieCode({ libelle, valeur, surChangement, erreur, autoFocus }: Props) {
  const id = useId();
  const [actif, setActif] = useState(false);
  const position = Math.min(valeur.length, LONGUEUR - 1);

  return (
    <div>
      <label htmlFor={id} className="sr-only">
        {libelle}
      </label>
      <div className="relative">
        <input
          id={id}
          value={valeur}
          onChange={({ target }) => surChangement(target.value.replace(/\D/g, '').slice(0, LONGUEUR))}
          onFocus={() => setActif(true)}
          onBlur={() => setActif(false)}
          inputMode="numeric"
          autoComplete="one-time-code"
          autoFocus={autoFocus}
          aria-invalid={erreur ? true : undefined}
          aria-describedby={erreur ? `${id}-erreur` : undefined}
          className="absolute inset-0 z-10 size-full cursor-text opacity-0"
        />
        <div aria-hidden className="grid grid-cols-6 gap-2 tablette:gap-2.5">
          {Array.from({ length: LONGUEUR }, (_, i) => (
            <span
              key={i}
              className={clsx(
                'grid h-15 place-items-center rounded-md border text-h2 transition',
                actif && i === position
                  ? 'border-primary bg-bg-elevated ring-3 ring-primary/25'
                  : erreur
                    ? 'border-danger bg-surface-2'
                    : 'border-transparent bg-surface-2',
              )}
            >
              {valeur[i]}
            </span>
          ))}
        </div>
      </div>
      {erreur && (
        <p id={`${id}-erreur`} role="alert" className="mt-2 text-caption text-danger">
          {erreur}
        </p>
      )}
    </div>
  );
}
