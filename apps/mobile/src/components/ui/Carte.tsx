import type { ReactNode } from 'react';
import { View, type ViewProps } from 'react-native';
import { creerStyles, radius, size, space, useTheme } from '@/theme';
import { Pression } from './Pression';
import { Texte } from './Texte';
import { CaretRightIcon, type Icone } from './icones';

export function Carte({ style, ...props }: ViewProps) {
  const styles = useStyles();
  return <View {...props} style={[styles.carte, style]} />;
}

interface PropsLigne {
  visuel: ReactNode;
  titre: string;
  detail?: string;
  fin?: ReactNode;
  derniere?: boolean;
  onPress?: () => void;
}

/** Ligne d'une liste. Avec `onPress`, elle devient un bouton suivi d'un chevron. */
export function LigneListe({ visuel, titre, detail, fin, derniere = false, onPress }: PropsLigne) {
  const styles = useStyles();
  const { couleurs } = useTheme();
  const contenu = (
    <>
      {visuel}
      <View style={styles.textes}>
        <Texte variante="subtitle">{titre}</Texte>
        {detail && (
          <Texte variante="label" couleur="text3" style={styles.detail}>
            {detail}
          </Texte>
        )}
      </View>
      {fin && <View>{fin}</View>}
      {onPress && <CaretRightIcon size={18} color={couleurs.text3} />}
    </>
  );
  const style = [styles.ligne, !derniere && styles.separateur];
  return onPress ? (
    <Pression onPress={onPress} style={style}>
      {contenu}
    </Pression>
  ) : (
    <View style={style}>{contenu}</View>
  );
}

interface PropsInformation extends Pick<PropsLigne, 'visuel' | 'fin' | 'derniere'> {
  libelle: string;
  valeur: string;
}

/** Ligne d'information : le libellé en petit, la valeur en dessous. */
export function LigneInformation({ visuel, libelle, valeur, fin, derniere = false }: PropsInformation) {
  const styles = useStyles();
  return (
    <View accessible style={[styles.ligne, !derniere && styles.separateur]}>
      {visuel}
      <View style={styles.textes}>
        <Texte variante="label" couleur="text3" style={styles.detail}>
          {libelle}
        </Texte>
        <Texte variante="subtitle">{valeur}</Texte>
      </View>
      {fin}
    </View>
  );
}

const TONS_PASTILLE = {
  neutre: { fond: 'surface2', couleur: 'text', weight: 'regular' },
  marque: { fond: 'primarySoft', couleur: 'primaryText', weight: 'regular' },
  succes: { fond: 'successSoft', couleur: 'success', weight: 'fill' },
} as const;

interface PropsPastille {
  icone: Icone;
  ton?: keyof typeof TONS_PASTILLE;
}

export function PastilleIcone({ icone: IconePastille, ton = 'neutre' }: PropsPastille) {
  const styles = useStyles();
  const { couleurs } = useTheme();
  const { fond, couleur, weight } = TONS_PASTILLE[ton];
  return (
    <View style={[styles.pastille, { backgroundColor: couleurs[fond] }]}>
      <IconePastille size={20} color={couleurs[couleur]} weight={weight} />
    </View>
  );
}

const useStyles = creerStyles(({ couleurs, relief }) => ({
  carte: { padding: space[3], borderRadius: radius.lg, backgroundColor: couleurs.surface, ...relief },
  ligne: {
    minHeight: size.listRow,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
  },
  separateur: { borderBottomWidth: 1, borderBottomColor: couleurs.divider },
  textes: { flex: 1 },
  detail: { fontFamily: 'Figtree_400Regular' },
  pastille: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
