import * as Linking from 'expo-linking';
import { useTranslation } from 'react-i18next';
import { Bouton } from '@/components/ui/Bouton';
import { useParametreTexte } from './useParametres';

/** Ouvre WhatsApp, ou un email à défaut, selon les réglages du back-office. `null` tant qu'ils ne sont pas connus. */
export function useAssistance(): (() => void) | null {
  const email = useParametreTexte('assistance.email');
  const whatsapp = useParametreTexte('assistance.whatsapp');
  const lien = whatsapp ? `https://wa.me/${whatsapp.replace(/\D/g, '')}` : email && `mailto:${email}`;
  return lien ? () => void Linking.openURL(lien).catch(() => undefined) : null;
}

export function BoutonAssistance({ variante = 'secondaire' }: { variante?: 'secondaire' | 'contour' }) {
  const { t } = useTranslation();
  const contacter = useAssistance();
  if (!contacter) return null;
  return (
    <Bouton
      libelle={t('commun.contacterAssistance')}
      variante={variante}
      onPress={contacter}
    />
  );
}
