import { View } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { useTheme } from '@/theme';
import { DRAPEAUX } from './drapeaux';
import { GlobeHemisphereWestIcon } from './icones';

/** Pays dont le drapeau représente une devise commune. Les autres codes commencent par celui du pays. */
const DEVISES_COMMUNES: Record<string, string> = { XAF: 'CM', XOF: 'CI' };
export const paysDevise = (codeDevise: string) => DEVISES_COMMUNES[codeDevise] ?? codeDevise.slice(0, 2);

/** Dessin seulement : la liste des pays vient de l'API. Un pays sans dessin garde le globe. */
export function Drapeau({ code }: { code: string }) {
  const { couleurs } = useTheme();
  const dessin = DRAPEAUX[code.toUpperCase()];
  if (!dessin) return <GlobeHemisphereWestIcon size={20} color={couleurs.text2} />;
  return (
    <View style={{ width: 24, height: 16, borderRadius: 3, overflow: 'hidden' }}>
      <SvgXml xml={dessin} width={24} height={16} />
    </View>
  );
}
