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
import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { EcranMaintenance } from '@/features/configuration/EcranMaintenance';
import { EcranMiseAJour } from '@/features/configuration/EcranMiseAJour';
import { FeuilleMiseAJour } from '@/features/configuration/FeuilleMiseAJour';
import { useMaintenance, useMiseAJour, useSuivreConfiguration } from '@/features/configuration/useParametres';
import { DialogueFinSession } from '@/features/session/DialogueFinSession';
import { EcranBienvenue } from '@/features/session/EcranBienvenue';
import { EcranVerrou } from '@/features/session/EcranVerrou';
import '@/i18n';
import { usePreferences } from '@/services/preferences';
import { clientRequetes, suivreReseau } from '@/services/reseau';
import { useSession } from '@/services/session';
import { demarrerSession, signalerActivite, suivreInactivite } from '@/services/verrouillage';
import { useTheme } from '@/theme';

export { PageErreur as ErrorBoundary } from '@/components/metier/PageErreur';

void SplashScreen.preventAutoHideAsync();

export default function GabaritRacine() {
  const { couleurs, sombre } = useTheme();
  const preferencesPretes = usePreferences((etat) => etat.pretes);
  const [sessionLue, setSessionLue] = useState(false);
  const [policesChargees, erreurPolices] = useFonts({
    Figtree_400Regular,
    Figtree_500Medium,
    Figtree_600SemiBold,
    Figtree_700Bold,
    Figtree_800ExtraBold,
  });
  // Sans la police de la marque, l'application reste utilisable avec celle du système.
  const pret = preferencesPretes && sessionLue && (policesChargees || erreurPolices !== null);

  useEffect(suivreReseau, []);
  useEffect(suivreInactivite, []);

  useEffect(() => {
    if (!preferencesPretes) return;
    // Sans présentation vue, l'application vient d'être installée : aucune session ne peut lui appartenir.
    void demarrerSession(usePreferences.getState().presentationVue).finally(() => setSessionLue(true));
  }, [preferencesPretes]);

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
    <GestureHandlerRootView
      style={{ flex: 1 }}
      // Chaque toucher compte comme une activité, sans être intercepté.
      onStartShouldSetResponderCapture={() => {
        signalerActivite();
        return false;
      }}
    >
      <QueryClientProvider client={clientRequetes}>
        <ThemeProvider value={themeNavigation}>
          <StatusBar style={sombre ? 'light' : 'dark'} />
          <Navigation />
          <DialogueFinSession />
        </ThemeProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}

function Navigation() {
  const ouverte = useSession(({ etat }) => etat === 'ouverte');
  const verrouillee = useSession((etat) => etat.verrouillee);
  const bienvenue = useSession((etat) => etat.bienvenue);
  useSuivreConfiguration();
  const miseAJour = useMiseAJour();
  const maintenance = useMaintenance();
  const enMaintenance = maintenance?.type === 'enCours';
  const [consultation, setConsultation] = useState(false);
  // Une prochaine maintenance doit s'annoncer à nouveau.
  if (consultation && !enMaintenance) setConsultation(false);

  let couverture: ReactNode = null;
  if (miseAJour?.type === 'obligatoire') couverture = <EcranMiseAJour {...miseAJour} />;
  else if (verrouillee) couverture = <EcranVerrou />;
  else if (bienvenue) couverture = <EcranBienvenue />;
  else if (ouverte && enMaintenance && !consultation) {
    couverture = <EcranMaintenance {...maintenance} surConsultation={() => setConsultation(true)} />;
  }
  const couverte = couverture !== null;

  return (
    <>
      <View
        style={{ flex: 1 }}
        accessibilityElementsHidden={couverte}
        importantForAccessibility={couverte ? 'no-hide-descendants' : 'auto'}
      >
        <BottomSheetModalProvider>
          <Stack screenOptions={{ headerShown: false }}>
            <Stack.Protected guard={ouverte}>
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="echanger/[operation]" />
              <Stack.Screen name="profil" />
              <Stack.Screen name="portefeuille" />
              <Stack.Screen name="marches/[symbole]" />
              <Stack.Screen name="notifications" />
            </Stack.Protected>
            <Stack.Protected guard={!ouverte}>
              <Stack.Screen name="(auth)" />
            </Stack.Protected>
            <Stack.Protected guard={__DEV__}>
              <Stack.Screen name="composants" />
            </Stack.Protected>
          </Stack>
          <FeuilleMiseAJour masquee={!ouverte || couverte} />
        </BottomSheetModalProvider>
      </View>
      {couverte && <View style={StyleSheet.absoluteFill}>{couverture}</View>}
    </>
  );
}
