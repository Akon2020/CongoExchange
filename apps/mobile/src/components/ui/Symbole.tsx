import Svg, { Circle, ClipPath, Defs, G, Path } from 'react-native-svg';
import { brand } from '@/theme';

/** Symbole simplifié de la marque. Ne pas le déformer ni changer ses couleurs. */
export function Symbole({ taille }: { taille: number }) {
  return (
    <Svg width={taille} height={taille} viewBox="0 0 100 100" accessibilityElementsHidden importantForAccessibility="no">
      <Defs>
        <ClipPath id="disque">
          <Circle cx={50} cy={50} r={43} />
        </ClipPath>
      </Defs>
      <Circle cx={50} cy={50} r={50} fill={brand.nightCongo} />
      <Circle cx={50} cy={50} r={46.5} fill="none" stroke={brand.goldRing} strokeWidth={3} />
      <G clipPath="url(#disque)">
        <Path d="M0 72C16 50 32 44 50 52C66 60 82 58 100 48V100H0Z" fill={brand.waveYellow} />
        <Path d="M0 79C18 59 34 54 52 61C68 68 84 64 100 56V100H0Z" fill={brand.waveRed} />
        <Path d="M0 88C22 70 38 67 56 72C72 77 86 70 100 63V100H0Z" fill={brand.waveBlue} />
      </G>
    </Svg>
  );
}
