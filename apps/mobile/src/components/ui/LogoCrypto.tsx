import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useTheme } from '@/theme';
import { Texte } from './Texte';

/** Dessins des cryptos connues (domaine public, CC0). La liste des cryptos vient de l'API. */
const DESSINS: Record<string, { fond: string; traces: { d: string; opacite?: number }[] }> = {
  USDT: {
    fond: '#26A17B',
    traces: [
      { d: 'M17.922 17.383v-.002c-.11.008-.677.042-1.942.042-1.01 0-1.721-.03-1.971-.042v.003c-3.888-.171-6.79-.848-6.79-1.658 0-.809 2.902-1.486 6.79-1.66v2.644c.254.018.982.061 1.988.061 1.207 0 1.812-.05 1.925-.06v-2.643c3.88.173 6.775.85 6.775 1.658 0 .81-2.895 1.485-6.775 1.657m0-3.59v-2.366h5.414V7.819H8.595v3.608h5.414v2.365c-4.4.202-7.709 1.074-7.709 2.118 0 1.044 3.309 1.915 7.709 2.118v7.582h3.913v-7.584c4.393-.202 7.694-1.073 7.694-2.116 0-1.043-3.301-1.914-7.694-2.117' },
    ],
  },
  BTC: {
    fond: '#F7931A',
    traces: [
      { d: 'M23.189 14.02c.314-2.096-1.283-3.223-3.465-3.975l.708-2.84-1.728-.43-.69 2.765c-.454-.114-.92-.22-1.385-.326l.695-2.783L15.596 6l-.708 2.839c-.376-.086-.746-.17-1.104-.26l.002-.009-2.384-.595-.46 1.846s1.283.294 1.256.312c.7.175.826.638.805 1.006l-.806 3.235c.048.012.11.03.18.057l-.183-.045-1.13 4.532c-.086.212-.303.531-.793.41.018.025-1.256-.313-1.256-.313l-.858 1.978 2.25.561c.418.105.828.215 1.231.318l-.715 2.872 1.727.43.708-2.84c.472.127.93.245 1.378.357l-.706 2.828 1.728.43.715-2.866c2.948.558 5.164.333 6.097-2.333.752-2.146-.037-3.385-1.588-4.192 1.13-.26 1.98-1.003 2.207-2.538zm-3.95 5.538c-.533 2.147-4.148.986-5.32.695l.95-3.805c1.172.293 4.929.872 4.37 3.11zm.535-5.569c-.487 1.953-3.495.96-4.47.717l.86-3.45c.975.243 4.118.696 3.61 2.733z' },
    ],
  },
  ETH: {
    fond: '#627EEA',
    traces: [
      { d: 'M16.498 4v8.87l7.497 3.35z', opacite: 0.602 },
      { d: 'M16.498 4L9 16.22l7.498-3.35z' },
      { d: 'M16.498 21.968v6.027L24 17.616z', opacite: 0.602 },
      { d: 'M16.498 27.995v-6.028L9 17.616z' },
      { d: 'M16.498 20.573l7.497-4.353-7.497-3.348z', opacite: 0.2 },
      { d: 'M9 16.22l7.498 4.353v-7.701z', opacite: 0.602 },
    ],
  },
  BNB: {
    fond: '#F3BA2F',
    traces: [
      { d: 'M12.116 14.404L16 10.52l3.886 3.886 2.26-2.26L16 6l-6.144 6.144 2.26 2.26zM6 16l2.26-2.26L10.52 16l-2.26 2.26L6 16zm6.116 1.596L16 21.48l3.886-3.886 2.26 2.259L16 26l-6.144-6.144-.003-.003 2.263-2.257zM21.48 16l2.26-2.26L26 16l-2.26 2.26L21.48 16zm-3.188-.002h.002V16L16 18.294l-2.291-2.29-.004-.004.004-.003.401-.402.195-.195L16 13.706l2.293 2.293z' },
    ],
  },
  SOL: {
    fond: '#66F9A1',
    traces: [
      { d: 'M9.925 19.687a.59.59 0 01.415-.17h14.366a.29.29 0 01.207.497l-2.838 2.815a.59.59 0 01-.415.171H7.294a.291.291 0 01-.207-.498l2.838-2.815zm0-10.517A.59.59 0 0110.34 9h14.366c.261 0 .392.314.207.498l-2.838 2.815a.59.59 0 01-.415.17H7.294a.291.291 0 01-.207-.497L9.925 9.17zm12.15 5.225a.59.59 0 00-.415-.17H7.294a.291.291 0 00-.207.498l2.838 2.815c.11.109.26.17.415.17h14.366a.291.291 0 00.207-.498l-2.838-2.815z' },
    ],
  },
  TRX: {
    fond: '#EF0027',
    traces: [
      { d: 'M21.932 9.913L7.5 7.257l7.595 19.112 10.583-12.894-3.746-3.562zm-.232 1.17l2.208 2.099-6.038 1.093 3.83-3.192zm-5.142 2.973l-6.364-5.278 10.402 1.914-4.038 3.364zm-.453.934l-1.038 8.58L9.472 9.487l6.633 5.502zm.96.455l6.687-1.21-7.67 9.343.983-8.133z' },
    ],
  },
};

/** Crypto dont le logo représente un réseau. */
const RESEAUX: Record<string, string> = { TRC20: 'TRX', BEP20: 'BNB', ERC20: 'ETH' };

function Dessin({ symbole, taille }: { symbole: string; taille: number }) {
  const { couleurs } = useTheme();
  const connu = DESSINS[symbole];
  if (!connu) {
    return (
      <View
        style={{
          width: taille,
          height: taille,
          borderRadius: taille / 2,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: couleurs.text3,
        }}
      >
        <Texte allowFontScaling={false} couleur="surface" style={{ fontSize: taille * 0.45, lineHeight: taille * 0.6 }}>
          {symbole.charAt(0)}
        </Texte>
      </View>
    );
  }
  return (
    <Svg width={taille} height={taille} viewBox="0 0 32 32">
      <Circle cx={16} cy={16} r={16} fill={connu.fond} />
      {connu.traces.map(({ d, opacite = 1 }) => (
        <Path key={d} d={d} fill="#FFFFFF" fillOpacity={opacite} fillRule="evenodd" />
      ))}
    </Svg>
  );
}

interface PropsLogo {
  symbole: string;
  taille?: number;
  /** Code du réseau, montré en petit sur le logo. */
  reseau?: string;
}

/** Logo d'une crypto. Son nom est toujours écrit à côté. */
export function LogoCrypto({ symbole, taille = 40, reseau }: PropsLogo) {
  const { couleurs } = useTheme();
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Dessin symbole={symbole} taille={taille} />
      {reseau && (
        <View
          style={{
            position: 'absolute',
            right: -4,
            bottom: -4,
            borderWidth: 2,
            borderRadius: taille,
            borderColor: couleurs.bg,
          }}
        >
          <Dessin symbole={RESEAUX[reseau] ?? reseau} taille={taille * 0.36} />
        </View>
      )}
    </View>
  );
}
