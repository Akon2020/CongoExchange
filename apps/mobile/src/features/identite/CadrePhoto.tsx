import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { brand, radius } from '@/theme';

const TRAIT = 3;
const FORMES = { document: { rapport: 1.57, largeur: 420 }, visage: { rapport: 0.75, largeur: 270 } };

interface PropsCadre {
  forme: keyof typeof FORMES;
  /** Caméra ou photo prise. */
  children: ReactNode;
}

/** Montre la caméra dans un cadre. Le tour est peint par-dessus : Android ne découpe pas toujours la caméra. */
export function CadrePhoto({ forme, children }: PropsCadre) {
  const { rapport, largeur: maximum } = FORMES[forme];
  const [largeur, setLargeur] = useState(0);
  const hauteur = largeur / rapport;
  return (
    <View
      onLayout={({ nativeEvent }) => setLargeur(nativeEvent.layout.width)}
      style={{ width: '100%', maxWidth: maximum, aspectRatio: rapport, alignSelf: 'center' }}
    >
      {/* En retrait, l'image finit sous le trait et ne laisse aucun filet au bord. */}
      <View style={[StyleSheet.absoluteFill, { margin: TRAIT / 2, overflow: 'hidden' }]}>{children}</View>
      {largeur > 0 && (
        <Svg width={largeur} height={hauteur} style={StyleSheet.absoluteFill} pointerEvents="none">
          <Path
            fillRule="evenodd"
            fill={brand.nightDeep}
            d={`M0 0H${largeur}V${hauteur}H0Z${tracer(forme, largeur, hauteur)}`}
          />
          <Path fill="none" stroke={brand.yellowKivu} strokeWidth={TRAIT} d={tracer(forme, largeur, hauteur)} />
        </Svg>
      )}
    </View>
  );
}

function tracer(forme: keyof typeof FORMES, largeur: number, hauteur: number): string {
  const bord = TRAIT / 2;
  const [l, h] = [largeur - TRAIT, hauteur - TRAIT];
  if (forme === 'visage') {
    const arc = `a${l / 2} ${h / 2} 0 1 0`;
    return `M${bord} ${hauteur / 2}${arc} ${l} 0${arc} ${-l} 0Z`;
  }
  const r = radius.lg;
  const coin = (x: number, y: number) => `a${r} ${r} 0 0 1 ${x} ${y}`;
  return `M${bord + r} ${bord}h${l - 2 * r}${coin(r, r)}v${h - 2 * r}${coin(-r, r)}h${2 * r - l}${coin(-r, -r)}v${2 * r - h}${coin(r, -r)}Z`;
}
