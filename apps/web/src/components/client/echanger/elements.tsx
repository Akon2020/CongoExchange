'use client';

import type { Icon } from '@phosphor-icons/react';
import { ArrowsDownUpIcon } from '@phosphor-icons/react/ssr';
import clsx from 'clsx';
import { useTranslations } from 'next-intl';
import type { ComponentProps, ReactNode } from 'react';
import { EnTeteClient } from '@/components/client/EnTeteClient';
import { ID_CONTENU } from '@/components/commun/EvitementContenu';
import { Carte } from '@/components/ui/Carte';
import { Progression } from '@/components/ui/Etats';
import { LigneDetail } from '@/components/ui/LigneDetail';
import { Pastille } from '@/components/ui/Pastille';
import { Link } from '@/i18n/navigation';

export function PageParcours({ titre, retour, children }: { titre: string; retour: string; children: ReactNode }) {
  return (
    <>
      <EnTeteClient titre={titre} retour={retour} />
      <main id={ID_CONTENU} className="px-5 pt-1 tablette:p-6 bureau:px-8 bureau:py-7">
        {children}
      </main>
    </>
  );
}

/** Saisie à gauche et récapitulatif à droite ; l'un sous l'autre sur un petit écran. */
export function DeuxColonnes({ children }: { children: ReactNode }) {
  return (
    <div className="grid grid-cols-1 items-start gap-4 bureau:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)]">
      {children}
    </div>
  );
}

export function Etapes({ etape, total, nom }: { etape: number; total: number; nom: string }) {
  const t = useTranslations('client.echange');
  return <Progression etape={etape} total={total} libelle={t('etape', { etape, total })} nomEtape={nom} />;
}

const SENS = [
  { cle: 'acheter', href: '/acheter' },
  { cle: 'vendre', href: '/vendre' },
] as const;

export function OngletsSens({ actif, symbole }: { actif: 'acheter' | 'vendre'; symbole: string }) {
  const t = useTranslations('client.actions');
  const echange = useTranslations('client.echange');
  return (
    <nav aria-label={echange('sens')} className="flex rounded-md bg-surface-2 p-1">
      {SENS.map(({ cle, href }) => (
        <Link
          key={cle}
          href={`${href}?crypto=${symbole}`}
          replace
          aria-current={cle === actif ? 'page' : undefined}
          className={clsx(
            'grid min-h-10 flex-1 place-items-center rounded-sm px-3 text-body-small font-bold transition',
            cle === actif ? 'bg-bg-elevated text-text shadow-1 dark:bg-surface-3' : 'text-text-2',
          )}
        >
          {t(cle)}
        </Link>
      ))}
    </nav>
  );
}

const ROND =
  'mx-auto grid size-12 place-items-center rounded-full bg-surface-2 transition hover:bg-surface-3 bureau:size-10';

export function BoutonInverser({
  libelle,
  ...props
}: { libelle: string } & Omit<ComponentProps<'button'>, 'className'>) {
  return (
    <button type="button" aria-label={libelle} title={libelle} {...props} className={ROND}>
      <ArrowsDownUpIcon className="size-5" aria-hidden />
    </button>
  );
}

export function LienInverser({ libelle, href }: { libelle: string; href: string }) {
  return (
    <Link href={href} replace aria-label={libelle} title={libelle} className={ROND}>
      <ArrowsDownUpIcon className="size-5" aria-hidden />
    </Link>
  );
}

export interface LigneRecapitulatif {
  libelle: string;
  /** Absente pendant le calcul, ou tant que rien n'est saisi. */
  valeur?: ReactNode;
  forte?: boolean;
}

export function Lignes({ lignes }: { lignes: LigneRecapitulatif[] }) {
  return (
    <dl>
      {lignes.map(({ libelle, valeur, forte }) => (
        <LigneDetail key={libelle} libelle={libelle}>
          {valeur ? (
            <span className={clsx(forte && 'text-body font-extrabold')}>{valeur}</span>
          ) : (
            <span className="font-normal text-text-3">…</span>
          )}
        </LigneDetail>
      ))}
    </dl>
  );
}

export function Recapitulatif(props: { titre: string; lignes: LigneRecapitulatif[]; children?: ReactNode }) {
  return (
    <Carte>
      <h2 className="mb-1 text-h3">{props.titre}</h2>
      <Lignes lignes={props.lignes} />
      {props.children && <div className="mt-4 flex flex-col gap-4">{props.children}</div>}
    </Carte>
  );
}

interface PropsResultat {
  icone: Icon;
  ton: ComponentProps<typeof Pastille>['ton'];
  titre: string;
  texte: string;
  children?: ReactNode;
}

/** Résultat d'un parcours, au centre d'une carte. */
export function Resultat({ icone, ton, titre, texte, children }: PropsResultat) {
  return (
    <div className="flex flex-col items-center py-4 text-center">
      <Pastille icone={icone} ton={ton} className="size-21" />
      <h2 className="mt-5 text-h2">{titre}</h2>
      <p className="mt-2 max-w-md text-body text-text-2">{texte}</p>
      {children && <div className="mt-6 w-full max-w-lg text-left">{children}</div>}
    </div>
  );
}

/** Actions d'un parcours : côte à côte, ou l'une sous l'autre sur un petit écran. */
export function Actions({ children }: { children: ReactNode }) {
  return <div className="grid gap-3 tablette:auto-cols-fr tablette:grid-flow-col">{children}</div>;
}
