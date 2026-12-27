import { ShieldCheckIcon } from '@phosphor-icons/react/ssr';
import type { ComponentProps, ReactNode } from 'react';
import { Pastille } from '@/components/ui/Pastille';
import { Link } from '@/i18n/navigation';

interface PropsTitre {
  titre: string;
  texte?: ReactNode;
  pastille?: ComponentProps<typeof Pastille>;
}

export function TitreAuth({ titre, texte, pastille }: PropsTitre) {
  return (
    <div className="mb-6">
      {pastille && <Pastille {...pastille} className="mb-5" />}
      <h1 className="text-h1">{titre}</h1>
      {texte && <p className="mt-2 text-body text-text-2">{texte}</p>}
    </div>
  );
}

export function LienTexte({ className = '', ...props }: ComponentProps<typeof Link>) {
  return (
    <Link
      {...props}
      className={`rounded-xs font-bold text-text underline decoration-primary decoration-2 underline-offset-4 ${className}`}
    />
  );
}

export function BoutonTexte(props: Omit<ComponentProps<'button'>, 'className'>) {
  return (
    <button
      type="button"
      {...props}
      className="mx-auto flex min-h-12 items-center px-3 text-body-small font-bold text-text disabled:text-text-3"
    />
  );
}

export function NoteAuth({ children }: { children: ReactNode }) {
  return (
    <p className="mt-6 flex items-center justify-center gap-2 text-center text-caption text-text-3">
      <ShieldCheckIcon className="size-4 shrink-0" aria-hidden />
      <span>{children}</span>
    </p>
  );
}
