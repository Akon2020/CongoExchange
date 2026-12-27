import { View } from 'react-native';
import { creerStyles, operationStatus, radius, useTheme, type OperationStatus, type ThemeColors } from '@/theme';
import { Texte } from './Texte';
import type { Icone } from './icones';

export type Ton = (typeof operationStatus)[OperationStatus]['tone'];

const TONS: Record<Ton, [fond: keyof ThemeColors, couleur: keyof ThemeColors]> = {
  neutral: ['surface2', 'text2'],
  // `text3` sur `surface2` reste juste sous le contraste AA (4,497 pour 4,5).
  muted: ['surface2', 'text2'],
  info: ['infoSoft', 'info'],
  warning: ['warningSoft', 'warning'],
  success: ['successSoft', 'success'],
  danger: ['dangerSoft', 'danger'],
};

interface PropsEtiquette {
  ton: Ton;
  libelle: string;
  icone?: Icone;
}

export function Etiquette({ ton, libelle, icone: IconeEtiquette }: PropsEtiquette) {
  const styles = useStyles();
  const { couleurs } = useTheme();
  const [fond, couleur] = TONS[ton];
  return (
    <View style={[styles.etiquette, { backgroundColor: couleurs[fond] }]}>
      {IconeEtiquette && <IconeEtiquette size={14} color={couleurs[couleur]} weight="fill" />}
      <Texte variante="label" couleur={couleur} style={styles.texte}>
        {libelle}
      </Texte>
    </View>
  );
}

const useStyles = creerStyles(() => ({
  etiquette: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.full,
  },
  texte: { fontSize: 12 },
}));
