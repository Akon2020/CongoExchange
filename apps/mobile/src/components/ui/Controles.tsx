import type { ReactNode } from 'react';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import { creerStyles, motion, radius, size, space, useTheme } from '@/theme';
import { Pression } from './Pression';
import { Texte } from './Texte';
import { CheckIcon, XIcon } from './icones';

interface PropsBascule {
  libelle: string;
  detail?: string;
  valeur: boolean;
  surChangement: (valeur: boolean) => void;
  desactive?: boolean;
}

interface PropsCase extends PropsBascule {
  /** Texte mis en forme, affiché à la place du libellé. */
  children?: ReactNode;
}

export function CaseACocher({ libelle, valeur, surChangement, desactive, children }: PropsCase) {
  const styles = useStyles();
  const { couleurs } = useTheme();
  return (
    <Pression
      accessibilityRole="checkbox"
      accessibilityLabel={libelle}
      accessibilityState={{ checked: valeur, disabled: Boolean(desactive) }}
      disabled={desactive}
      onPress={() => surChangement(!valeur)}
      style={[styles.ligne, desactive && styles.desactive]}
    >
      <View style={[styles.case, valeur && styles.caseActive]}>
        {valeur && <CheckIcon size={14} color={couleurs.onPrimary} weight="bold" />}
      </View>
      <Texte variante="bodySmall" style={styles.libelle}>
        {children ?? libelle}
      </Texte>
    </Pression>
  );
}

export function Interrupteur({ libelle, detail, valeur, surChangement, desactive }: PropsBascule) {
  const styles = useStyles();
  return (
    <Pression
      accessibilityRole="switch"
      accessibilityLabel={libelle}
      accessibilityHint={detail}
      accessibilityState={{ checked: valeur, disabled: Boolean(desactive) }}
      disabled={desactive}
      onPress={() => surChangement(!valeur)}
      style={[styles.ligne, desactive && styles.desactive]}
    >
      <View style={styles.libelle}>
        <Texte variante="subtitle">{libelle}</Texte>
        {detail && (
          <Texte variante="label" couleur="text3" style={styles.detail}>
            {detail}
          </Texte>
        )}
      </View>
      <View style={[styles.piste, valeur && styles.pisteActive]}>
        <Animated.View
          style={[
            styles.curseur,
            {
              transform: [{ translateX: valeur ? 18 : 0 }],
              transitionProperty: 'transform',
              transitionDuration: motion.fast,
            },
          ]}
        />
      </View>
    </Pression>
  );
}

/** Rond d'un choix unique. Le rôle et l'état se posent sur la surface tactile qui l'entoure. */
export function Radio({ actif }: { actif: boolean }) {
  const styles = useStyles();
  return <View style={[styles.radio, actif && styles.radioActif]} />;
}

interface PropsSegments<T extends string> {
  /** Nom du groupe, lu par les lecteurs d'écran. */
  libelle: string;
  options: readonly { valeur: T; libelle: string }[];
  valeur: T;
  surChangement: (valeur: T) => void;
}

export function Segments<T extends string>({ libelle, options, valeur, surChangement }: PropsSegments<T>) {
  const styles = useStyles();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={libelle} style={styles.segments}>
      {options.map((option) => {
        const actif = option.valeur === valeur;
        return (
          <Pression
            key={option.valeur}
            accessibilityRole="radio"
            accessibilityLabel={option.libelle}
            accessibilityState={{ checked: actif }}
            onPress={() => surChangement(option.valeur)}
            style={[styles.segment, actif && styles.segmentActif]}
          >
            <Texte variante="label" couleur={actif ? 'text' : 'text2'} style={styles.texteSegment}>
              {option.libelle}
            </Texte>
          </Pression>
        );
      })}
    </View>
  );
}

interface PropsPuce {
  libelle: string;
  /** Nom lu par les lecteurs d'écran, s'il faut préciser le libellé. */
  nom?: string;
  active?: boolean;
  /** Coche d'un choix multiple, ou croix d'un filtre à retirer. */
  signe?: 'coche' | 'croix';
  onPress: () => void;
}

export function Puce({ libelle, nom = libelle, active = false, signe, onPress }: PropsPuce) {
  const styles = useStyles();
  const { couleurs } = useTheme();
  return (
    <Pression
      accessibilityLabel={nom}
      accessibilityState={{ selected: active }}
      hitSlop={8}
      onPress={onPress}
      style={[styles.puce, active && styles.puceActive]}
    >
      {signe === 'coche' && active && <CheckIcon size={14} color={couleurs.bg} weight="bold" />}
      <Texte variante="label" couleur={active ? 'bg' : 'text2'}>
        {libelle}
      </Texte>
      {signe === 'croix' && <XIcon size={14} color={active ? couleurs.bg : couleurs.text2} weight="bold" />}
    </Pression>
  );
}

const useStyles = creerStyles(({ couleurs, sombre, relief }) => ({
  ligne: { minHeight: size.touchMin, flexDirection: 'row', alignItems: 'center', gap: space[2] },
  desactive: { opacity: 0.5 },
  libelle: { flex: 1 },
  detail: { fontFamily: 'Figtree_400Regular' },
  case: {
    width: 22,
    height: 22,
    borderRadius: radius.xs,
    borderWidth: 2,
    borderColor: couleurs.text3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  caseActive: { borderColor: couleurs.primary, backgroundColor: couleurs.primary },
  piste: {
    width: 46,
    height: 28,
    padding: 3,
    borderRadius: radius.full,
    backgroundColor: couleurs.text3,
  },
  pisteActive: { backgroundColor: couleurs.primary },
  curseur: { width: 22, height: 22, borderRadius: radius.full, backgroundColor: '#FFFFFF' },
  radio: {
    width: 20,
    height: 20,
    borderRadius: radius.full,
    borderWidth: 2,
    borderColor: couleurs.text3,
  },
  radioActif: { borderWidth: 6, borderColor: couleurs.primary },
  segments: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: radius.md,
    backgroundColor: couleurs.surface2,
  },
  segment: {
    flex: 1,
    minHeight: 40,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentActif: sombre
    ? { backgroundColor: couleurs.surface3 }
    : { backgroundColor: couleurs.surface, ...relief },
  texteSegment: { fontSize: 14 },
  puce: {
    minHeight: 34,
    paddingHorizontal: 14,
    borderRadius: radius.full,
    backgroundColor: couleurs.surface2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  puceActive: { backgroundColor: couleurs.text },
}));
