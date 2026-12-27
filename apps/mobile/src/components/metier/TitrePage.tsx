import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Texte } from '@/components/ui/Texte';
import { space } from '@/theme';

/** Grand titre et son explication, en haut d'un formulaire. */
export function TitrePage({ titre, texte }: { titre: string; texte: ReactNode }) {
  return (
    <View style={{ gap: space[1] }}>
      <Texte variante="h1" accessibilityRole="header">
        {titre}
      </Texte>
      <Texte couleur="text2">{texte}</Texte>
    </View>
  );
}
