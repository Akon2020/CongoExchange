import { useTranslation } from 'react-i18next';
import { Pression } from '@/components/ui/Pression';
import { Texte } from '@/components/ui/Texte';
import { CaretDownIcon } from '@/components/ui/icones';
import { usePreferences } from '@/services/preferences';
import { creerStyles, radius, useTheme } from '@/theme';

/** Change de langue avant la connexion, sans passer par les réglages. */
export function PuceLangue() {
  const styles = useStyles();
  const { t } = useTranslation();
  const { couleurs } = useTheme();
  const langue = usePreferences((etat) => etat.langue);
  return (
    <Pression
      accessibilityLabel={t('commun.changerLangue')}
      hitSlop={8}
      onPress={() => usePreferences.setState({ langue: langue === 'fr' ? 'en' : 'fr' })}
      style={styles.puce}
    >
      <Texte variante="label" couleur="text2">
        {langue.toUpperCase()}
      </Texte>
      <CaretDownIcon size={14} color={couleurs.text2} />
    </Pression>
  );
}

const useStyles = creerStyles(({ couleurs }) => ({
  puce: {
    minHeight: 34,
    paddingHorizontal: 14,
    borderRadius: radius.full,
    backgroundColor: couleurs.surface2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
}));
