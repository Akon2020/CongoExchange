import clsx from 'clsx';
import { useId } from 'react';

const LARGEUR = 100;
const HAUTEUR = 32;

interface Props {
  /** Du plus ancien au plus récent. */
  valeurs: string[];
  enBaisse: boolean;
  className?: string;
}

/** Petite courbe décorative : la variation est toujours écrite à côté. */
export function Courbe({ valeurs, enBaisse, className }: Props) {
  const id = useId();
  const nombres = valeurs.map(Number);
  if (nombres.length < 2) return <span className={clsx('block', className)} />;

  const minimum = Math.min(...nombres);
  const etendue = Math.max(...nombres) - minimum || 1;
  const points = nombres.map((valeur, i) => {
    const x = (i / (nombres.length - 1)) * LARGEUR;
    const y = HAUTEUR - 2 - ((valeur - minimum) / etendue) * (HAUTEUR - 4);
    return `${x.toFixed(2)},${y.toFixed(2)}`;
  });
  return (
    <svg
      viewBox={`0 0 ${LARGEUR} ${HAUTEUR}`}
      preserveAspectRatio="none"
      aria-hidden
      className={clsx('block', enBaisse ? 'text-danger' : 'text-success', className)}
    >
      <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="currentColor" stopOpacity="0.25" />
        <stop offset="1" stopColor="currentColor" stopOpacity="0" />
      </linearGradient>
      <polygon points={`0,${HAUTEUR} ${points.join(' ')} ${LARGEUR},${HAUTEUR}`} fill={`url(#${id})`} />
      <polyline
        points={points.join(' ')}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
