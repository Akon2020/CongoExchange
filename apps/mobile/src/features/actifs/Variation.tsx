import { View } from 'react-native';
import { Texte } from '@/components/ui/Texte';
import { usePreferences } from '@/services/preferences';
import { radius, useTheme } from '@/theme';
import { formaterVariation } from '@/utils/montants';

interface PropsVariation {
  pourcentage: string;
  /** Sur un fond de couleur, sinon texte seul. */
  pastille?: boolean;
}

export function Variation({ pourcentage, pastille = false }: PropsVariation) {
  const { couleurs } = useTheme();
  const langue = usePreferences((etat) => etat.langue);
  const enBaisse = pourcentage.startsWith('-');
  const texte = (
    <Texte variante="label" couleur={enBaisse ? 'danger' : 'success'}>
      {formaterVariation(pourcentage, langue)}
    </Texte>
  );
  if (!pastille) return texte;
  return (
    <View
      style={{
        minWidth: 76,
        paddingHorizontal: 8,
        paddingVertical: 6,
        borderRadius: radius.sm,
        alignItems: 'center',
        backgroundColor: enBaisse ? couleurs.dangerSoft : couleurs.successSoft,
      }}
    >
      {texte}
    </View>
  );
}
