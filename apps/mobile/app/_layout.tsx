import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import {
  Figtree_400Regular,
  Figtree_500Medium,
  Figtree_600SemiBold,
  Figtree_700Bold,
  Figtree_800ExtraBold,
} from '@expo-google-fonts/figtree';
import { QueryClientProvider } from '@tanstack/react-query';
import { useFonts } from 'expo-font';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import '@/i18n';
import { usePreferences } from '@/services/preferences';
import { clientRequetes, suivreReseau } from '@/services/reseau';
import { useTheme } from '@/theme';

export { PageErreur as ErrorBoundary } from '@/components/metier/PageErreur';

void SplashScreen.preventAutoHideAsync();

export default function GabaritRacine() {
  const { couleurs, sombre } = useTheme();
  const preferencesPretes = usePreferences((etat) => etat.pretes);
  const [policesChargees, erreurPolices] = useFonts({
    Figtree_400Regular,
    Figtree_500Medium,
    Figtree_600SemiBold,
    Figtree_700Bold,
    Figtree_800ExtraBold,
  });
  // Sans la police de la marque, l'application reste utilisable avec celle du système.
  const pret = preferencesPretes && (policesChargees || erreurPolices !== null);

  useEffect(suivreReseau, []);

  useEffect(() => {
    if (pret) SplashScreen.hide();
  }, [pret]);

  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(couleurs.bg);
  }, [couleurs.bg]);

  if (!pret) return null;

  const base = sombre ? DarkTheme : DefaultTheme;
  const themeNavigation = {
    ...base,
    colors: { ...base.colors, primary: couleurs.primary, background: couleurs.bg, text: couleurs.text },
  };

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <QueryClientProvider client={clientRequetes}>
        <ThemeProvider value={themeNavigation}>
          <BottomSheetModalProvider>
            <StatusBar style={sombre ? 'light' : 'dark'} />
            <Stack screenOptions={{ headerShown: false }}>
              <Stack.Protected guard={__DEV__}>
                <Stack.Screen name="composants" />
              </Stack.Protected>
            </Stack>
          </BottomSheetModalProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}
