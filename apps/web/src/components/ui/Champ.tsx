import type { Icon } from '@phosphor-icons/react';
import { CheckCircleIcon, LockSimpleIcon, WarningCircleIcon } from '@phosphor-icons/react/ssr';
import clsx from 'clsx';
import { useId, type ComponentProps } from 'react';

type Props = Omit<ComponentProps<'input'>, 'id' | 'className'> & {
  libelle: string;
  icone?: Icon;
  aide?: string;
  erreur?: string;
  valide?: boolean;
};

export function Champ({ libelle, icone: Icone, aide, erreur, valide = false, ...props }: Props) {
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
          'flex h-14 items-center gap-3 rounded-md border bg-surface-2 px-4 transition',
          'focus-within:border-primary focus-within:bg-bg-elevated focus-within:ring-3 focus-within:ring-primary/25',
          'has-disabled:opacity-60',
          erreur ? 'border-danger' : valide ? 'border-success' : 'border-transparent',
        )}
      >
        {Icone && <Icone className="size-5 shrink-0 text-text-2" aria-hidden />}
        <input
          {...props}
          id={id}
          aria-invalid={erreur ? true : undefined}
          aria-describedby={message ? idMessage : undefined}
          className="h-full min-w-0 flex-1 bg-transparent text-body outline-none placeholder:text-text-3"
        />
        {props.disabled ? (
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
