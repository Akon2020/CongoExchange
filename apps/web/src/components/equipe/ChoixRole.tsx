import type { ComponentProps } from 'react';
import type { Roles } from '@/lib/api/services';

type Props = Omit<ComponentProps<'input'>, 'type' | 'className' | 'value'> & {
  libelle: string;
  roles: Roles['roles'];
  /** Rôle actuel, à ne pas proposer. */
  exclu?: string;
};

export function ChoixRole({ libelle, roles, exclu, ...props }: Props) {
  return (
    <fieldset>
      <legend className="mb-2 text-label text-text-2">{libelle}</legend>
      <div className="flex flex-col gap-2">
        {roles
          .filter(({ code }) => code !== exclu)
          .map(({ code, nom, description }) => (
            <label
              key={code}
              className="flex items-start gap-3 rounded-md border px-4 py-3 transition has-checked:border-primary has-checked:bg-primary-soft has-focus-visible:outline-2"
            >
              <input
                {...props}
                type="radio"
                value={code}
                className="mt-0.5 size-5 shrink-0 appearance-none rounded-full border-2 border-text-3 transition checked:border-6 checked:border-primary"
              />
              <span>
                <span className="block text-body-small font-semibold">{nom}</span>
                <span className="block text-caption font-normal text-text-2">{description}</span>
              </span>
            </label>
          ))}
      </div>
    </fieldset>
  );
}
