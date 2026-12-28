import { ActivityIndicator } from 'react-native';
import { creerStyles, radius, size, space, useTheme, type ThemeColors } from '@/theme';
import { Pression, type PropsPression } from './Pression';
import { Texte } from './Texte';
import type { Icone } from './icones';

type Variante = 'principal' | 'secondaire' | 'contour' | 'danger';

const COULEUR_TEXTE: Record<Variante, keyof ThemeColors> = {
  principal: 'onPrimary',
  secondaire: 'text',
  contour: 'text',
  danger: 'danger',
};

interface PropsBouton extends Omit<PropsPression, 'children' | 'style'> {
  libelle: string;
  variante?: Variante;
  chargement?: boolean;
}

export function Bouton({
  libelle,
  variante = 'principal',
  chargement = false,
  disabled,
  ...props
}: PropsBouton) {
  const styles = useStyles();
  const { couleurs } = useTheme();
  const couleur = disabled ? 'textDisabled' : COULEUR_TEXTE[variante];

  return (
    <Pression
      {...props}
      accessibilityLabel={libelle}
      accessibilityState={{ disabled: Boolean(disabled), busy: chargement }}
      disabled={disabled || chargement}
      style={[styles.base, styles[variante], disabled && styles.desactive]}
    >
      {chargement && <ActivityIndicator color={couleurs[couleur]} />}
      <Texte variante="button" couleur={couleur} centre>
        {libelle}
      </Texte>
    </Pression>
  );
}

/** Petit bouton principal, placé au bout d'une ligne. */
export function BoutonPilule({ libelle, disabled, ...props }: Omit<PropsBouton, 'variante' | 'chargement'>) {
  const styles = useStyles();
  return (
    <Pression
      accessibilityLabel={libelle}
      {...props}
      hitSlop={7}
      disabled={disabled}
      style={[styles.pilule, disabled && styles.desactive]}
    >
      <Texte variante="label" couleur={disabled ? 'textDisabled' : 'onPrimary'} style={styles.textePilule}>
        {libelle}
      </Texte>
    </Pression>
  );
}

interface PropsBoutonRond extends Omit<PropsPression, 'children' | 'style'> {
  /** Nom lu par les lecteurs d'écran : l'icône seule ne suffit pas. */
  libelle: string;
  icone: Icone;
  taille?: number;
}

export function BoutonRond({ libelle, icone: IconeBouton, taille = 44, ...props }: PropsBoutonRond) {
  const styles = useStyles();
  const { couleurs } = useTheme();
  return (
    <Pression {...props} accessibilityLabel={libelle} hitSlop={(size.touchMin - taille) / 2} style={[styles.rond, { width: taille, height: taille }]}>
      <IconeBouton size={taille * 0.45} color={couleurs.text} weight="bold" />
    </Pression>
  );
}

const useStyles = creerStyles(({ couleurs }) => ({
  pilule: {
    height: 34,
    paddingHorizontal: space[3],
    borderRadius: radius.full,
    justifyContent: 'center',
    backgroundColor: couleurs.primary,
  },
  textePilule: { fontFamily: 'Figtree_700Bold' },
  base: {
    minHeight: size.button,
    paddingHorizontal: space[5],
    paddingVertical: space[1],
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  principal: { backgroundColor: couleurs.primary },
  secondaire: { backgroundColor: couleurs.surface2 },
  contour: { borderWidth: 1, borderColor: couleurs.border },
  danger: { backgroundColor: couleurs.surface2 },
  desactive: { backgroundColor: couleurs.surface3, borderWidth: 0 },
  rond: {
    borderRadius: radius.full,
    backgroundColor: couleurs.surface2,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
