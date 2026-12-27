import * as Linking from 'expo-linking';
import { useTranslation } from 'react-i18next';
import { Bouton } from '@/components/ui/Bouton';
import { useParametreTexte } from './useParametres';

/** Écrit à l'adresse d'assistance réglée dans le back-office. Absent tant qu'elle n'est pas connue. */
export function BoutonAssistance() {
  const { t } = useTranslation();
  const email = useParametreTexte('assistance.email');
  if (!email) return null;
  return (
    <Bouton
      libelle={t('commun.contacterAssistance')}
      variante="secondaire"
      onPress={() => void Linking.openURL(`mailto:${email}`).catch(() => undefined)}
    />
  );
}
