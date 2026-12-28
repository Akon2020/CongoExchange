import type { Icon } from '@phosphor-icons/react';
import { CheckIcon, XIcon } from '@phosphor-icons/react/ssr';
import clsx from 'clsx';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

export function Squelette({ className }: { className?: string }) {
  return <div aria-hidden className={clsx('animate-pulse rounded-full bg-surface-3', className)} />;
}

/** Remplace une liste pendant son chargement. */
export function SqueletteLignes({ nombre = 4 }: { nombre?: number }) {
  const t = useTranslations('commun');
  return (
    <div role="status">
      <span className="sr-only">{t('chargement')}</span>
      {Array.from({ length: nombre }, (_, i) => (
        <div key={i} className="flex min-h-16 items-center gap-3 border-b border-divider last:border-b-0">
          <Squelette className="size-10" />
          <div className="flex flex-1 flex-col gap-2">
            <Squelette className="h-3 w-2/5" />
            <Squelette className="h-2.5 w-1/4" />
          </div>
        </div>
      ))}
    </div>
  );
}

interface PropsEtatVide {
  icone: Icon;
  titre: string;
  texte: string;
  action?: ReactNode;
}

export function EtatVide({ icone: Icone, titre, texte, action }: PropsEtatVide) {
  return (
    <div className="flex flex-col items-center gap-2 px-4 py-12 text-center">
      <span className="mb-2 grid size-16 place-items-center rounded-full bg-surface-2">
        <Icone className="size-7 text-text-2" aria-hidden />
      </span>
      <h2 className="text-h3">{titre}</h2>
      <p className="max-w-sm text-body-small text-text-2">{texte}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

interface PropsProgression {
  etape: number;
  total: number;
  /** Texte complet, par exemple « Étape 2 sur 3 ». */
  libelle: string;
  nomEtape: string;
}

export function Progression({ etape, total, libelle, nomEtape }: PropsProgression) {
  return (
    <div>
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={etape}
        aria-label={nomEtape}
        aria-valuetext={libelle}
        className="flex gap-1"
      >
        {Array.from({ length: total }, (_, i) => (
          <span
            key={i}
            className={clsx('h-1 flex-1 rounded-full', i < etape ? 'bg-primary' : 'bg-surface-3')}
          />
        ))}
      </div>
      <p aria-hidden className="mt-2 flex justify-between text-caption text-text-2">
        {libelle}
        <strong className="text-text">{nomEtape}</strong>
      </p>
    </div>
  );
}

export interface EtapeSuivi {
  titre: string;
  detail?: string;
  etat: 'faite' | 'enCours' | 'aVenir' | 'echec';
}

export function SuiviEtapes({ etapes }: { etapes: EtapeSuivi[] }) {
  return (
    <ol>
      {etapes.map(({ titre, detail, etat }, i) => (
        <li
          key={i}
          aria-current={etat === 'enCours' ? 'step' : undefined}
          className="group flex gap-4 last:*:pb-0"
        >
          <div className="relative flex w-8 shrink-0 justify-center pb-6">
            <span
              aria-hidden
              className={clsx(
                'absolute inset-y-0 w-0.5 group-last:hidden',
                etat === 'faite' ? 'bg-success' : 'bg-surface-3',
              )}
            />
            <span
              className={clsx(
                'relative grid size-7 place-items-center rounded-full',
                etat === 'faite' && 'bg-success text-surface',
                etat === 'echec' && 'bg-danger text-surface',
                etat === 'enCours' && 'bg-info-soft ring-4 ring-surface',
                etat === 'aVenir' && 'border-2 border-surface-3 bg-surface-2',
              )}
            >
              {etat === 'faite' && <CheckIcon className="size-4" weight="bold" aria-hidden />}
              {etat === 'echec' && <XIcon className="size-4" weight="bold" aria-hidden />}
              {etat === 'enCours' && <span className="size-2 rounded-full bg-info" />}
            </span>
          </div>
          <div className="pb-6">
            <p className={clsx('text-body-small font-semibold', etat === 'aVenir' && 'text-text-2')}>
              {titre}
            </p>
            {detail && <p className="text-caption font-normal text-text-3">{detail}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}
