import { Stack } from 'expo-router';
import { usePreferences } from '@/services/preferences';

export default function GabaritAuth() {
  const presentationVue = usePreferences((etat) => etat.presentationVue);
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="presentation" />
      <Stack.Protected guard={presentationVue} redirectTo="presentation">
        <Stack.Screen name="connexion" />
        <Stack.Screen name="inscription" />
        <Stack.Screen name="mot-de-passe-oublie" />
      </Stack.Protected>
    </Stack>
  );
}
