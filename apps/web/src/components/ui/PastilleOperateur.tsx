import clsx from 'clsx';

/** Clarté perçue d'une couleur `#RRGGBB`, de 0 à 255. */
function clarte(couleur: string): number {
  const [rouge = 0, vert = 0, bleu = 0] = (couleur.slice(1).match(/../g) ?? []).map((octet) => parseInt(octet, 16));
  return 0.299 * rouge + 0.587 * vert + 0.114 * bleu;
}

/** Initiale d'un opérateur sur sa couleur de marque. Le nom est toujours écrit à côté. */
export function PastilleOperateur({ nom, couleur, petite = false }: { nom: string; couleur: string | null; petite?: boolean }) {
  return (
    <span
      aria-hidden
      style={{ backgroundColor: couleur ?? undefined }}
      className={clsx(
        'grid shrink-0 place-items-center rounded-full font-bold',
        petite ? 'size-6.5 text-overline' : 'size-8.5 text-caption',
        !couleur && 'bg-surface-3',
        couleur && (clarte(couleur) > 165 ? 'text-night-congo' : 'text-white'),
      )}
    >
      {nom.charAt(0).toUpperCase()}
    </span>
  );
}
