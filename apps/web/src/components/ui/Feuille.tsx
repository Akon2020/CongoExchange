'use client';

import { XIcon } from '@phosphor-icons/react/ssr';
import clsx from 'clsx';
import { useTranslations } from 'next-intl';
import { useEffect, useId, useRef, type ReactNode } from 'react';

interface Props {
  ouverte: boolean;
  surFermeture: () => void;
  titre: string;
  /** `bas` : feuille sur mobile, fenêtre centrée au-delà. `gauche` : menu latéral sur fond de marque. */
  position?: 'bas' | 'gauche';
  /** Fenêtre plus large, pour un formulaire. */
  large?: boolean;
  children: ReactNode;
}

/** Repose sur l'élément `dialog` : focus retenu, touche Échap et arrière-plan inerte sont natifs. */
export function Feuille({ ouverte, surFermeture, titre, position = 'bas', large = false, children }: Props) {
  const t = useTranslations('commun');
  const dialogue = useRef<HTMLDialogElement>(null);
  const idTitre = useId();

  useEffect(() => {
    const element = dialogue.current;
    if (!element) return;
    if (ouverte && !element.open) element.showModal();
    if (!ouverte && element.open) element.close();
  }, [ouverte]);

  const enBas = position === 'bas';

  return (
    <dialog
      ref={dialogue}
      aria-labelledby={idTitre}
      onClose={surFermeture}
      onClick={(evenement) => {
        // Un clic sur l'arrière-plan vise le dialogue lui-même, jamais son contenu.
        if (evenement.target === evenement.currentTarget) surFermeture();
      }}
      className={clsx(
        'max-w-none transition-all transition-discrete duration-280 backdrop:bg-scrim',
        enBas && (large ? 'tablette:max-w-xl' : 'tablette:max-w-md'),
        enBas
          ? 'mt-auto w-full translate-y-full rounded-t-xl bg-bg-elevated text-text open:translate-y-0 starting:open:translate-y-full max-h-dvh overflow-y-auto tablette:m-auto tablette:rounded-xl'
          : 'h-dvh max-h-none w-75 -translate-x-full bg-hero-gradient-3 text-on-brand open:translate-x-0 starting:open:-translate-x-full',
      )}
    >
      {enBas ? (
        <div className="px-5 pt-2.5 pb-8">
          <div aria-hidden className="mx-auto mb-4 h-1 w-10 rounded-full bg-border tablette:invisible" />
          <div className="mb-5 flex items-center justify-between gap-4">
            <h2 id={idTitre} className="text-h3">
              {titre}
            </h2>
            <button
              type="button"
              onClick={surFermeture}
              aria-label={t('fermer')}
              className="grid size-12 place-items-center rounded-full bg-surface-2"
            >
              <XIcon className="size-5" aria-hidden />
            </button>
          </div>
          {children}
        </div>
      ) : (
        <div className="flex min-h-full flex-col">
          <h2 id={idTitre} className="sr-only">
            {titre}
          </h2>
          {children}
        </div>
      )}
    </dialog>
  );
}
