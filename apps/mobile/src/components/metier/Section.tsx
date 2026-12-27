import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Carte } from '@/components/ui/Carte';
import { Texte } from '@/components/ui/Texte';
import { space } from '@/theme';

/** Titre en petites capitales et lignes regroupées dans une carte. */
export function Section({ titre, children }: { titre: string; children: ReactNode }) {
  return (
    <View style={{ gap: space[1] }}>
      <Texte variante="overline" couleur="text3" accessibilityRole="header" style={{ paddingHorizontal: space[0] }}>
        {titre}
      </Texte>
      <Carte style={{ paddingVertical: space[0] }}>{children}</Carte>
    </View>
  );
}
