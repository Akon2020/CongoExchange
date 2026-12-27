import { Tabs } from 'expo-router/js-tabs';
import { useTranslation } from 'react-i18next';
import { BarreOnglets, ONGLETS } from '@/components/metier/BarreOnglets';

export default function GabaritOnglets() {
  const { t } = useTranslation();
  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <BarreOnglets {...props} />}>
      {ONGLETS.map(({ route, cle }) => (
        <Tabs.Screen key={route} name={route} options={{ title: t(`navigation.${cle}`) }} />
      ))}
    </Tabs>
  );
}
