import clsx from 'clsx';
import type { ComponentProps, ReactNode } from 'react';

type PropsControle = Omit<ComponentProps<'input'>, 'type' | 'className'> & { children: ReactNode };

const ETIQUETTE = 'flex min-h-12 items-center gap-2.5 text-body-small';

export function CaseACocher({ children, ton = 'marque', ...props }: PropsControle & { ton?: 'marque' | 'succes' }) {
  return (
    <label className={ETIQUETTE}>
      <input
        {...props}
        type="checkbox"
        className={clsx(
          'grid size-5 shrink-0 appearance-none place-items-center rounded-xs border-2 border-text-3 transition',
          ton === 'succes'
            ? 'checked:border-success checked:bg-success before:border-surface'
            : 'checked:border-primary checked:bg-primary before:border-on-primary',
          "before:h-1.5 before:w-2.5 before:-translate-y-px before:-rotate-45 before:border-b-2 before:border-l-2 before:opacity-0 before:content-[''] checked:before:opacity-100",
        )}
      />
      <span>{children}</span>
    </label>
  );
}

export function BoutonRadio({ children, ton = 'marque', ...props }: PropsControle & { ton?: 'marque' | 'danger' }) {
  return (
    <label className={ETIQUETTE}>
      <input
        {...props}
        type="radio"
        className={clsx(
          'size-5 shrink-0 appearance-none rounded-full border-2 border-text-3 transition checked:border-6',
          ton === 'danger' ? 'checked:border-danger' : 'checked:border-primary',
        )}
      />
      <span>{children}</span>
    </label>
  );
}

/** Interrupteur seul, à nommer avec `aria-label` quand le texte est ailleurs dans la ligne. */
export function Bascule(props: Omit<ComponentProps<'input'>, 'type' | 'className'>) {
  return (
    <input
      {...props}
      type="checkbox"
      role="switch"
      className={clsx(
        'relative h-7 w-12 shrink-0 cursor-pointer appearance-none rounded-full bg-text-3 transition checked:bg-primary',
        'disabled:cursor-default disabled:opacity-40',
        "before:absolute before:top-1 before:left-1 before:size-5 before:rounded-full before:bg-white before:shadow-1 before:transition before:content-[''] checked:before:translate-x-5",
      )}
    />
  );
}

export function Interrupteur({ children, ...props }: PropsControle) {
  return (
    <label className={clsx(ETIQUETTE, 'justify-between')}>
      <span>{children}</span>
      <Bascule {...props} />
    </label>
  );
}

interface Option {
  valeur: string;
  libelle: string;
}

type PropsSegments = Omit<ComponentProps<'input'>, 'type' | 'className' | 'value' | 'defaultValue'> & {
  /** Nom du groupe, lu par les lecteurs d'écran. */
  libelle: string;
  name: string;
  options: Option[];
  valeurInitiale?: string;
};

export function Segments({ libelle, options, valeurInitiale, ...props }: PropsSegments) {
  return (
    <fieldset className="flex rounded-md bg-surface-2 p-1">
      <legend className="sr-only">{libelle}</legend>
      {options.map(({ valeur, libelle: texte }) => (
        <label
          key={valeur}
          className={clsx(
            'grid min-h-10 flex-1 place-items-center rounded-sm px-3 text-body-small font-bold text-text-2 transition',
            'has-checked:bg-bg-elevated has-checked:text-text has-checked:shadow-1 dark:has-checked:bg-surface-3',
            'has-focus-visible:outline-2 has-focus-visible:outline-offset-2',
          )}
        >
          <input
            {...props}
            type="radio"
            value={valeur}
            defaultChecked={valeur === valeurInitiale}
            className="sr-only"
          />
          {texte}
        </label>
      ))}
    </fieldset>
  );
}

export function Puce({ active = false, ...props }: ComponentProps<'button'> & { active?: boolean }) {
  return (
    <button
      type="button"
      {...props}
      aria-pressed={active}
      className={clsx(
        'inline-flex min-h-9 items-center gap-2 rounded-full px-3.5 text-label transition tablette:px-4',
        active ? 'bg-text text-bg' : 'bg-surface-2 text-text-2',
      )}
    />
  );
}
