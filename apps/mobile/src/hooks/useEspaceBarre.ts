import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { size } from '@/theme';

/** Place de la barre d'onglets flottante, au-dessus du geste ou des boutons du système. */
export function useEspaceBarre() {
  const { bottom } = useSafeAreaInsets();
  const marge = Math.max(bottom, size.navBarInset);
  return { marge, hauteurTotale: marge + size.navBar };
}
