import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Pression } from '@/components/ui/Pression';
import { Texte } from '@/components/ui/Texte';
import { usePreferences } from '@/services/preferences';
import { creerStyles, radius, space } from '@/theme';
import { calculerPart, versSaisie } from '@/utils/montants';

const PARTS = [25, 50, 75, 100];

interface PropsParts {
  solde: string;
  decimales: number;
  surChoix: (saisie: string) => void;
  /** Ne propose pas la totalité du solde. */
  sansMaximum?: boolean;
}

/** Saisit un quart, la moitié, les trois quarts ou la totalité du solde. */
export function PartsSolde({ solde, decimales, surChoix, sansMaximum }: PropsParts) {
  const styles = useStyles();
  const { t } = useTranslation();
  const langue = usePreferences((etat) => etat.langue);
  if (solde === '0') return null;
  return (
    <View style={styles.parts}>
      {PARTS.filter((part) => part < 100 || !sansMaximum).map((part) => (
        <Pression
          key={part}
          accessibilityLabel={t('echange.utiliserPart', { part })}
          hitSlop={{ top: 6, bottom: 6 }}
          onPress={() => surChoix(versSaisie(calculerPart(solde, part, decimales), langue))}
          style={styles.part}
        >
          <Texte variante="label" couleur="text2">
            {part === 100 ? t('echange.max') : t('echange.part', { part })}
          </Texte>
        </Pression>
      ))}
    </View>
  );
}

const useStyles = creerStyles(({ couleurs }) => ({
  parts: { flexDirection: 'row', gap: space[1] },
  part: {
    flex: 1,
    minHeight: 36,
    borderRadius: radius.full,
    backgroundColor: couleurs.surface2,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
