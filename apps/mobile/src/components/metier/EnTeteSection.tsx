import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Pression } from '@/components/ui/Pression';
import { Texte } from '@/components/ui/Texte';
import { CaretRightIcon } from '@/components/ui/icones';
import { space, useTheme } from '@/theme';

/** Titre d'une partie de l'écran, avec un lien facultatif vers la liste complète. */
export function EnTeteSection({ titre, surToutVoir }: { titre: string; surToutVoir?: () => void }) {
  const { t } = useTranslation();
  const { couleurs } = useTheme();
  return (
    <View style={{ minHeight: 28, flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
      <Texte variante="h3" accessibilityRole="header" style={{ flex: 1 }}>
        {titre}
      </Texte>
      {surToutVoir && (
        <Pression
          accessibilityLabel={t('commun.toutVoirDe', { titre })}
          hitSlop={12}
          onPress={surToutVoir}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}
        >
          <Texte variante="label" couleur="text2">
            {t('commun.toutVoir')}
          </Texte>
          <CaretRightIcon size={14} color={couleurs.text2} weight="bold" />
        </Pression>
      )}
    </View>
  );
}
