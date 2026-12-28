import { useEffect, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View, type DimensionValue } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { creerStyles, radius, space, useTheme } from '@/theme';
import { Texte } from './Texte';
import { CheckIcon, XIcon, type Icone } from './icones';

interface PropsSquelette {
  largeur: DimensionValue;
  hauteur: number;
  rayon?: number;
}

export function Squelette({ largeur, hauteur, rayon = radius.full }: PropsSquelette) {
  const styles = useStyles();
  const mouvementReduit = useReducedMotion();
  const opacite = useSharedValue(1);

  useEffect(() => {
    if (!mouvementReduit) opacite.set(withRepeat(withTiming(0.5, { duration: 900 }), -1, true));
  }, [mouvementReduit, opacite]);

  const anime = useAnimatedStyle(() => ({ opacity: opacite.get() }));
  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.squelette, { width: largeur, height: hauteur, borderRadius: rayon }, anime]}
    />
  );
}

/** Tient la place d'une carte ou d'un graphique. */
export function SqueletteBloc({ hauteur }: { hauteur: number }) {
  const { t } = useTranslation();
  return (
    <View
      accessible
      accessibilityLabel={t('commun.chargement')}
      style={{ height: hauteur, borderRadius: radius.lg, overflow: 'hidden' }}
    >
      <Squelette largeur="100%" hauteur={hauteur} rayon={radius.lg} />
    </View>
  );
}

interface PropsEtatVide {
  icone: Icone;
  titre: string;
  texte: string;
  /** Une action pour en sortir. */
  action?: ReactNode;
}

export function EtatVide({ icone: IconeVide, titre, texte, action }: PropsEtatVide) {
  const styles = useStyles();
  const { couleurs } = useTheme();
  return (
    <View style={styles.vide}>
      <View style={styles.rondVide}>
        <IconeVide size={28} color={couleurs.text2} />
      </View>
      <Texte variante="h3" centre accessibilityRole="header">
        {titre}
      </Texte>
      <Texte variante="bodySmall" couleur="text2" centre>
        {texte}
      </Texte>
      {action && <View style={styles.action}>{action}</View>}
    </View>
  );
}

interface PropsProgression {
  etape: number;
  total: number;
  /** Texte complet, par exemple « Étape 2 sur 3 ». */
  libelle: string;
  nomEtape: string;
}

export function Progression({ etape, total, libelle, nomEtape }: PropsProgression) {
  const styles = useStyles();
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={nomEtape}
      accessibilityValue={{ min: 0, max: total, now: etape, text: libelle }}
    >
      <View style={styles.barres}>
        {Array.from({ length: total }, (_, i) => (
          <View key={i} style={[styles.barre, i < etape && styles.barreFaite]} />
        ))}
      </View>
      <View style={styles.legende}>
        <Texte variante="caption" couleur="text2">
          {libelle}
        </Texte>
        <Texte variante="caption" style={styles.nomEtape}>
          {nomEtape}
        </Texte>
      </View>
    </View>
  );
}

export interface EtapeSuivi {
  titre: string;
  detail?: string;
  etat: 'faite' | 'enCours' | 'aVenir' | 'echec';
}

export function SuiviEtapes({ etapes }: { etapes: EtapeSuivi[] }) {
  const styles = useStyles();
  const { couleurs } = useTheme();
  return (
    <View>
      {etapes.map(({ titre, detail, etat }, i) => {
        const derniere = i === etapes.length - 1;
        return (
          <View key={i} accessible style={styles.etape}>
            <View style={styles.colonne}>
              <View style={[styles.point, styles[etat]]}>
                {etat === 'faite' && <CheckIcon size={16} color={couleurs.surface} weight="bold" />}
                {etat === 'echec' && <XIcon size={16} color={couleurs.surface} weight="bold" />}
                {etat === 'enCours' && <View style={styles.pointInterieur} />}
              </View>
              {!derniere && <View style={[styles.trait, etat === 'faite' && styles.traitFait]} />}
            </View>
            <View style={!derniere && styles.contenuEtape}>
              <Texte variante="subtitle" couleur={etat === 'aVenir' ? 'text2' : 'text'}>
                {titre}
              </Texte>
              {detail && (
                <Texte variante="caption" couleur="text3">
                  {detail}
                </Texte>
              )}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const useStyles = creerStyles(({ couleurs }) => ({
  squelette: { backgroundColor: couleurs.surface3 },
  vide: { alignItems: 'center', gap: space[1], paddingHorizontal: space[3], paddingVertical: space[7] },
  action: { alignSelf: 'stretch', marginTop: space[3], gap: space[2] },
  rondVide: {
    width: 64,
    height: 64,
    marginBottom: space[1],
    borderRadius: radius.full,
    backgroundColor: couleurs.surface2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  barres: { flexDirection: 'row', gap: 4 },
  barre: { flex: 1, height: 4, borderRadius: radius.full, backgroundColor: couleurs.surface3 },
  barreFaite: { backgroundColor: couleurs.primary },
  legende: { marginTop: space[1], flexDirection: 'row', justifyContent: 'space-between' },
  nomEtape: { fontFamily: 'Figtree_700Bold' },
  etape: { flexDirection: 'row', gap: space[2] },
  colonne: { alignItems: 'center' },
  point: {
    width: 28,
    height: 28,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  faite: { backgroundColor: couleurs.success },
  enCours: { backgroundColor: couleurs.infoSoft },
  echec: { backgroundColor: couleurs.danger },
  aVenir: { backgroundColor: couleurs.surface2, borderWidth: 2, borderColor: couleurs.surface3 },
  pointInterieur: { width: 8, height: 8, borderRadius: radius.full, backgroundColor: couleurs.info },
  trait: { flex: 1, width: 2, backgroundColor: couleurs.surface3 },
  traitFait: { backgroundColor: couleurs.success },
  contenuEtape: { paddingBottom: space[4] },
}));
