import type { ReactNode } from 'react';
import { View } from 'react-native';
import { creerStyles, radius, space, useTheme, type ThemeColors } from '@/theme';
import { Texte } from './Texte';
import { CheckCircleIcon, InfoIcon, WarningCircleIcon, WarningIcon, type Icone } from './icones';

type Ton = 'information' | 'attention' | 'erreur' | 'succes' | 'neutre';

const TONS: Record<Ton, { fond: keyof ThemeColors; couleur: keyof ThemeColors; icone: Icone }> = {
  information: { fond: 'infoSoft', couleur: 'info', icone: InfoIcon },
  attention: { fond: 'warningSoft', couleur: 'warning', icone: WarningIcon },
  erreur: { fond: 'dangerSoft', couleur: 'danger', icone: WarningCircleIcon },
  succes: { fond: 'successSoft', couleur: 'success', icone: CheckCircleIcon },
  neutre: { fond: 'surface2', couleur: 'text2', icone: InfoIcon },
};

interface PropsBandeau {
  texte: string;
  ton?: Ton;
  icone?: Icone;
  action?: ReactNode;
}

export function Bandeau({ texte, ton = 'information', icone, action }: PropsBandeau) {
  const styles = useStyles();
  const { couleurs } = useTheme();
  const { fond, couleur, icone: iconeTon } = TONS[ton];
  const IconeBandeau = icone ?? iconeTon;
  return (
    <View
      accessibilityRole={ton === 'erreur' ? 'alert' : undefined}
      accessibilityLiveRegion="polite"
      style={[styles.bandeau, { backgroundColor: couleurs[fond] }]}
    >
      <IconeBandeau size={20} color={couleurs[couleur]} weight="fill" />
      <Texte variante="bodySmall" style={styles.texte}>
        {texte}
      </Texte>
      {action}
    </View>
  );
}

const useStyles = creerStyles(() => ({
  bandeau: {
    minHeight: 44,
    paddingHorizontal: space[3],
    paddingVertical: space[2],
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
  },
  texte: { flex: 1 },
}));
