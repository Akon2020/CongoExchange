import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Radio } from '@/components/ui/Controles';
import { Pression } from '@/components/ui/Pression';
import { Texte } from '@/components/ui/Texte';
import { THEMES, usePreferences, type ChoixTheme as Theme } from '@/services/preferences';
import { brand, creerStyles, darkColors, lightColors, radius, space } from '@/theme';

// Titre puis texte de chaque aperçu. « Système » chevauche les deux fonds : un gris lisible sur les deux.
const LIGNES: Record<Theme, [string, string]> = {
  systeme: [lightColors.text3, lightColors.text3],
  clair: [lightColors.text2, lightColors.textDisabled],
  sombre: [darkColors.text2, darkColors.textDisabled],
};

/** Trois aperçus miniatures de l'application, un par thème. */
export function ChoixTheme() {
  const styles = useStyles();
  const { t } = useTranslation();
  const choix = usePreferences((etat) => etat.theme);

  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={t('profil.apparence.theme')}
      style={styles.groupe}
    >
      {THEMES.map((theme) => {
        const actif = theme === choix;
        return (
          <Pression
            key={theme}
            accessibilityRole="radio"
            accessibilityLabel={t(`profil.apparence.${theme}`)}
            accessibilityState={{ checked: actif }}
            onPress={() => usePreferences.setState({ theme })}
            style={styles.choix}
          >
            <View
              style={[
                styles.apercu,
                { backgroundColor: theme === 'sombre' ? darkColors.bg : lightColors.bg },
                actif && styles.apercuActif,
              ]}
            >
              {theme === 'systeme' && <View style={styles.moitieSombre} />}
              <View style={[styles.ligne, { width: '60%', backgroundColor: LIGNES[theme][0] }]} />
              <View style={styles.solde} />
              <View
                style={[styles.ligne, { width: '78%', height: 6, backgroundColor: LIGNES[theme][1] }]}
              />
              <View style={styles.bouton} />
            </View>
            <View style={styles.legende}>
              <Radio actif={actif} />
              <Texte variante="label">{t(`profil.apparence.${theme}`)}</Texte>
            </View>
          </Pression>
        );
      })}
    </View>
  );
}

const useStyles = creerStyles(({ couleurs }) => ({
  groupe: { flexDirection: 'row', gap: 14 },
  choix: { flex: 1, gap: space[1] },
  apercu: {
    height: 118,
    padding: 12,
    gap: space[1],
    overflow: 'hidden',
    borderRadius: 18,
    borderWidth: 2,
    borderColor: couleurs.border,
  },
  apercuActif: { borderColor: couleurs.primary },
  moitieSombre: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: 0,
    width: '50%',
    backgroundColor: darkColors.bg,
  },
  ligne: { height: 8, borderRadius: radius.full },
  solde: { height: 34, borderRadius: 8, backgroundColor: brand.nightCongo },
  bouton: {
    width: 36,
    height: 14,
    marginTop: space[0],
    borderRadius: 5,
    backgroundColor: brand.yellowKivu,
  },
  legende: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space[1] },
}));
