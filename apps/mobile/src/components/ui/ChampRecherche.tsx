import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TextInput, View } from 'react-native';
import { creerStyles, radius, space, typography, useTheme } from '@/theme';
import { Pression } from './Pression';
import { MagnifyingGlassIcon, XCircleIcon } from './icones';

interface PropsRecherche {
  libelle: string;
  valeur: string;
  surChangement: (valeur: string) => void;
  autoFocus?: boolean;
}

export function ChampRecherche({ libelle, valeur, surChangement, autoFocus }: PropsRecherche) {
  const styles = useStyles();
  const { couleurs } = useTheme();
  const { t } = useTranslation();
  const [actif, setActif] = useState(false);
  return (
    <View style={[styles.cadre, actif && styles.actif]}>
      <MagnifyingGlassIcon size={20} color={couleurs.text2} />
      <TextInput
        accessibilityLabel={libelle}
        placeholder={libelle}
        placeholderTextColor={couleurs.text3}
        selectionColor={couleurs.primary}
        value={valeur}
        onChangeText={surChangement}
        autoFocus={autoFocus}
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={40}
        returnKeyType="search"
        onFocus={() => setActif(true)}
        onBlur={() => setActif(false)}
        style={styles.saisie}
      />
      {valeur !== '' && (
        <Pression accessibilityLabel={t('commun.effacer')} hitSlop={14} onPress={() => surChangement('')}>
          <XCircleIcon size={20} color={couleurs.text2} weight="fill" />
        </Pression>
      )}
    </View>
  );
}

const useStyles = creerStyles(({ couleurs }) => ({
  cadre: {
    height: 54,
    paddingHorizontal: space[3],
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: couleurs.surface2,
    backgroundColor: couleurs.surface2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
  },
  actif: { borderColor: couleurs.primary, backgroundColor: couleurs.surface },
  saisie: { ...typography.body, flex: 1, height: '100%', padding: 0, color: couleurs.text },
}));
