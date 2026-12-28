import { useId } from 'react';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';
import { useTheme } from '@/theme';

interface PropsCourbe {
  /** Du plus ancien au plus récent. */
  valeurs: string[];
  enBaisse: boolean;
  largeur: number;
  hauteur: number;
  /** Grand graphique : repères horizontaux et point sur la dernière valeur. */
  detaillee?: boolean;
}

/** Courbe décorative : les valeurs utiles sont toujours écrites à côté. */
export function Courbe({ valeurs, enBaisse, largeur, hauteur, detaillee = false }: PropsCourbe) {
  const { couleurs } = useTheme();
  // Une adresse interne au SVG n'accepte que des caractères simples.
  const id = `aire${useId().replace(/\W/g, '')}`;
  // Les nombres flottants ne servent qu'à placer les points.
  const nombres = valeurs.map(Number);
  if (nombres.length < 2) return null;

  const couleur = enBaisse ? couleurs.danger : couleurs.success;
  const marge = detaillee ? 8 : 2;
  const minimum = Math.min(...nombres);
  const etendue = Math.max(...nombres) - minimum || 1;
  const points = nombres.map((valeur, i) => ({
    x: marge / 2 + (i / (nombres.length - 1)) * (largeur - marge),
    y: hauteur - marge - ((valeur - minimum) / etendue) * (hauteur - 2 * marge),
  }));
  const trace = points.map(({ x, y }, i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
  const dernier = points.at(-1);
  return (
    <Svg width={largeur} height={hauteur} accessibilityElementsHidden importantForAccessibility="no">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={couleur} stopOpacity={0.28} />
          <Stop offset="1" stopColor={couleur} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      {detaillee &&
        [0.25, 0.5, 0.75].map((part) => (
          <Line
            key={part}
            x1={0}
            x2={largeur}
            y1={hauteur * part}
            y2={hauteur * part}
            stroke={couleurs.border}
            strokeDasharray="4 4"
          />
        ))}
      <Path d={`${trace}L${largeur - marge / 2} ${hauteur}L${marge / 2} ${hauteur}Z`} fill={`url(#${id})`} />
      <Path d={trace} fill="none" stroke={couleur} strokeWidth={detaillee ? 2 : 1.5} strokeLinejoin="round" />
      {detaillee && dernier && (
        <Circle cx={dernier.x} cy={dernier.y} r={5} fill={couleur} stroke={couleurs.bg} strokeWidth={2} />
      )}
    </Svg>
  );
}
