import { CircleNotchIcon } from '@phosphor-icons/react/ssr';
import clsx from 'clsx';
import type { ComponentProps } from 'react';
import { Link } from '@/i18n/navigation';

type Variante = 'principal' | 'secondaire' | 'contour' | 'danger' | 'contourNuit';
type Taille = 'normal' | 'compact';

interface Apparence {
  variante?: Variante;
  taille?: Taille;
}

const VARIANTES: Record<Variante, string> = {
  principal: 'bg-primary text-on-primary active:bg-primary-pressed',
  secondaire: 'bg-surface-2 text-text',
  contour: 'border text-text',
  danger: 'bg-surface-2 text-danger',
  contourNuit: 'border border-white/20 text-white',
};

const TAILLES: Record<Taille, string> = {
  normal: 'min-h-13.5 px-6 text-button',
  compact: 'min-h-12 px-5 text-body-small font-bold bureau:min-h-11',
};

function classesBouton({ variante = 'principal', taille = 'normal' }: Apparence, classe?: string) {
  return clsx(
    'inline-flex items-center justify-center gap-2.5 rounded-md text-center transition active:scale-97',
    'disabled:pointer-events-none disabled:bg-surface-3 disabled:text-text-disabled',
    VARIANTES[variante],
    TAILLES[taille],
    classe,
  );
}

type PropsBouton = ComponentProps<'button'> & Apparence & { chargement?: boolean };

export function Bouton({
  variante,
  taille,
  chargement = false,
  className,
  children,
  onClick,
  ...props
}: PropsBouton) {
  return (
    <button
      type="button"
      {...props}
      // Le bouton reste focalisable pendant le chargement, mais ne se déclenche plus.
      aria-disabled={chargement || undefined}
      aria-busy={chargement || undefined}
      onClick={chargement ? (evenement) => evenement.preventDefault() : onClick}
      className={classesBouton({ variante, taille }, className)}
    >
      {chargement && <CircleNotchIcon className="size-5 animate-spin" weight="bold" aria-hidden />}
      {children}
    </button>
  );
}

export function LienBouton({
  variante,
  taille,
  className,
  ...props
}: ComponentProps<typeof Link> & Apparence) {
  return <Link {...props} className={classesBouton({ variante, taille }, className)} />;
}

/** Action écrite en couleur dans une ligne de tableau. */
export function BoutonTexte(props: Omit<ComponentProps<'button'>, 'className'>) {
  return (
    <button
      type="button"
      {...props}
      className="min-h-12 rounded-sm px-3 text-label whitespace-nowrap text-primary-text hover:bg-surface-2 bureau:min-h-10"
    />
  );
}
