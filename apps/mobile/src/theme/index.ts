import { StyleSheet, useColorScheme, type TextStyle, type ViewStyle } from 'react-native';
import { usePreferences } from '@/services/preferences';
import { darkColors, elevation, lightColors, type ThemeColors } from './tokens';

export * from './tokens';

export interface Theme {
  sombre: boolean;
  couleurs: ThemeColors;
  /** Carte posée sur le fond : ombre légère en clair, bordure en sombre. */
  relief: ViewStyle;
}

const CLAIR: Theme = { sombre: false, couleurs: lightColors, relief: elevation.level1 };
const SOMBRE: Theme = {
  sombre: true,
  couleurs: darkColors,
  relief: { borderWidth: 1, borderColor: darkColors.border },
};

export function useTheme(): Theme {
  const systeme = useColorScheme();
  const choix = usePreferences((etat) => etat.theme);
  const sombre = choix === 'systeme' ? systeme === 'dark' : choix === 'sombre';
  return sombre ? SOMBRE : CLAIR;
}

/** Prépare une feuille de styles par thème et renvoie le hook qui choisit la bonne. */
export function creerStyles<T extends Record<string, ViewStyle | TextStyle>>(
  fabrique: (theme: Theme) => T,
) {
  const clair = StyleSheet.create(fabrique(CLAIR));
  const sombre = StyleSheet.create(fabrique(SOMBRE));
  return function useStyles() {
    return useTheme().sombre ? sombre : clair;
  };
}
