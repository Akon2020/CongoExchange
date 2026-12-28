import type { Icon } from '@phosphor-icons/react';
import { CaretDownIcon, CheckCircleIcon, LockSimpleIcon, WarningCircleIcon } from '@phosphor-icons/react/ssr';
import clsx from 'clsx';
import { useId, type ComponentProps, type ReactNode } from 'react';

interface Apparence {
  libelle: string;
  icone?: Icon;
  /** Remplace l'icône, par exemple un drapeau et un indicatif. */
  avant?: ReactNode;
  /** Action à droite de la saisie. */
  apres?: ReactNode;
  aide?: string;
  erreur?: string;
  valide?: boolean;
  /** Saisie d'un montant, en grand. */
  montant?: boolean;
}

interface PropsCadre extends Apparence {
  desactive?: boolean;
  /** Saisie sur plusieurs lignes. */
  haute?: boolean;
  children: (attributs: {
    id: string;
    className: string;
    'aria-invalid'?: true;
    'aria-describedby'?: string;
  }) => ReactNode;
}

function Cadre({ libelle, icone: Icone, avant, apres, aide, erreur, valide, montant, desactive, haute, children }: PropsCadre) {
  const id = useId();
  const idMessage = `${id}-message`;
  const message = erreur ?? aide;

  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-label text-text-2">
        {libelle}
      </label>
      <div
        className={clsx(
          'flex gap-3 rounded-md border bg-surface-2 px-4 transition',
          haute ? 'items-start' : 'h-14 items-center',
          'focus-within:border-primary focus-within:bg-bg-elevated focus-within:ring-3 focus-within:ring-primary/25',
          desactive && 'opacity-60',
          erreur ? 'border-danger' : valide ? 'border-success' : 'border-transparent',
        )}
      >
        {Icone && <Icone className="size-5 shrink-0 text-text-2" aria-hidden />}
        {avant}
        {children({
          id,
          'aria-invalid': erreur ? true : undefined,
          'aria-describedby': message ? idMessage : undefined,
          className: clsx(
            'h-full min-w-0 flex-1 bg-transparent outline-none placeholder:text-text-3',
            montant ? 'text-h3' : 'text-body',
          ),
        })}
        {apres}
        {desactive ? (
          <LockSimpleIcon className="size-5 shrink-0 text-text-3" aria-hidden />
        ) : (
          valide && <CheckCircleIcon className="size-5 shrink-0 text-success" weight="fill" aria-hidden />
        )}
      </div>
      {message && (
        <p
          id={idMessage}
          className={clsx('flex items-center gap-1.5 text-caption', erreur ? 'text-danger' : 'text-text-3')}
        >
          {erreur && <WarningCircleIcon className="size-4 shrink-0" weight="fill" aria-hidden />}
          {message}
        </p>
      )}
    </div>
  );
}

type PropsChamp = Omit<ComponentProps<'input'>, 'id' | 'className'> & Apparence;

export function Champ({ libelle, icone, avant, apres, aide, erreur, valide, montant, ...props }: PropsChamp) {
  return (
    <Cadre {...{ libelle, icone, avant, apres, aide, erreur, valide, montant }} desactive={props.disabled}>
      {(attributs) => <input {...props} {...attributs} />}
    </Cadre>
  );
}

type PropsSelection = Omit<ComponentProps<'select'>, 'id' | 'className'> & Omit<Apparence, 'apres' | 'montant'>;

export function ChampSelection({ libelle, icone, avant, aide, erreur, valide, ...props }: PropsSelection) {
  const fleche = <CaretDownIcon className="pointer-events-none size-4 shrink-0 text-text-2" weight="bold" aria-hidden />;
  return (
    <Cadre
      {...{ libelle, icone, avant, aide, erreur, valide }}
      apres={props.disabled ? undefined : fleche}
      desactive={props.disabled}
    >
      {({ className, ...attributs }) => (
        <select
          {...props}
          {...attributs}
          className={clsx(className, '-mr-8 cursor-pointer appearance-none truncate pr-8 *:bg-bg-elevated *:text-text')}
        />
      )}
    </Cadre>
  );
}

type PropsZone = Omit<ComponentProps<'textarea'>, 'id' | 'className'> & Pick<Apparence, 'libelle' | 'aide' | 'erreur'>;

export function ZoneTexte({ libelle, aide, erreur, rows = 2, ...props }: PropsZone) {
  return (
    <Cadre {...{ libelle, aide, erreur }} desactive={props.disabled} haute>
      {({ className, ...attributs }) => (
        <textarea {...props} {...attributs} rows={rows} className={clsx(className, 'block resize-y py-3.5')} />
      )}
    </Cadre>
  );
}
