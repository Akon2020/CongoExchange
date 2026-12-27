import clsx from 'clsx';

const TAILLES = {
  petit: 'size-9 text-caption',
  moyen: 'size-10 text-label',
  grand: 'size-16 text-h2',
};

interface Props {
  nom: string;
  taille?: keyof typeof TAILLES;
  /** Couleur de marque pour la personne connectée, neutre pour les autres. */
  neutre?: boolean;
  className?: string;
}

function initiales(nom: string): string {
  const mots = nom.trim().split(/\s+/);
  const lettres = mots.length > 1 ? [mots[0], mots.at(-1)] : mots;
  return lettres.map((mot) => mot?.charAt(0) ?? '').join('').toUpperCase();
}

export function Avatar({ nom, taille = 'moyen', neutre = false, className }: Props) {
  return (
    <span
      aria-hidden
      className={clsx(
        'grid shrink-0 place-items-center rounded-full font-extrabold',
        neutre ? 'bg-info-soft text-info' : 'bg-primary text-on-primary',
        TAILLES[taille],
        className,
      )}
    >
      {initiales(nom)}
    </span>
  );
}
