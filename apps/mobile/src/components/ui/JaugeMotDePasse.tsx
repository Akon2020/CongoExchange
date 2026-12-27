import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { creerStyles, radius, space, useTheme, type ThemeColors } from '@/theme';
import { CRITERES, FORCES, evaluerMotDePasse } from '@/utils/motDePasse';
import { Texte } from './Texte';
import { CheckCircleIcon, CircleIcon } from './icones';

const COULEURS: Record<(typeof FORCES)[number], keyof ThemeColors> = {
  faible: 'danger',
  moyenne: 'warning',
  forte: 'success',
};

interface PropsJauge {
  valeur: string;
  /** Absente tant que l'API n'a pas donné ses paramètres : le critère n'est alors pas affiché. */
  longueurMinimale: number | undefined;
}

export function JaugeMotDePasse({ valeur, longueurMinimale }: PropsJauge) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { couleurs } = useTheme();
  const { criteres, force } = evaluerMotDePasse(valeur, longueurMinimale ?? 1);
  const niveau = valeur === '' ? 0 : FORCES.indexOf(force) + 1;
  const couleur = COULEURS[force];

  return (
    <View style={styles.bloc}>
      <View style={styles.barres}>
        {FORCES.map((nom, i) => (
          <View key={nom} style={[styles.barre, i < niveau && { backgroundColor: couleurs[couleur] }]} />
        ))}
      </View>
      {niveau > 0 && (
        <Texte variante="caption" couleur={couleur} accessibilityLiveRegion="polite" style={styles.force}>
          {t(`motDePasse.force.${force}`)}
        </Texte>
      )}
      <View style={styles.criteres}>
        {CRITERES.filter((critere) => critere !== 'longueur' || longueurMinimale).map((critere) => {
          const respecte = criteres[critere];
          const texte = t(`motDePasse.criteres.${critere}`, { nombre: longueurMinimale });
          return (
            <View
              key={critere}
              accessible
              accessibilityLabel={`${texte}, ${t(respecte ? 'motDePasse.respecte' : 'motDePasse.nonRespecte')}`}
              style={styles.critere}
            >
              {respecte ? (
                <CheckCircleIcon size={16} color={couleurs.success} weight="fill" />
              ) : (
                <CircleIcon size={16} color={couleurs.text3} />
              )}
              <Texte variante="caption" couleur={respecte ? 'text' : 'text2'}>
                {texte}
              </Texte>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const useStyles = creerStyles(({ couleurs }) => ({
  bloc: { gap: space[1] },
  barres: { flexDirection: 'row', gap: 4 },
  barre: { flex: 1, height: 4, borderRadius: radius.full, backgroundColor: couleurs.surface3 },
  force: { fontFamily: 'Figtree_700Bold' },
  criteres: { gap: space[1] },
  critere: { flexDirection: 'row', alignItems: 'center', gap: space[1] },
}));
