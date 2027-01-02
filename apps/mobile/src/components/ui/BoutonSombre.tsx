import { brand, creerStyles, radius, size } from '@/theme';
import { Pression } from './Pression';
import type { Icone } from './icones';

interface PropsBoutonSombre {
  libelle: string;
  icone: Icone;
  onPress: () => void;
  actif?: boolean;
  carre?: boolean;
  disabled?: boolean;
}

/** Bouton rond des écrans de l'appareil photo, sombres dans les deux thèmes. */
export function BoutonSombre({ libelle, icone: IconeBouton, onPress, actif, carre, disabled }: PropsBoutonSombre) {
  const styles = useStyles();
  return (
    <Pression
      accessibilityLabel={libelle}
      accessibilityRole={actif === undefined ? 'button' : 'switch'}
      accessibilityState={{ checked: actif, disabled: Boolean(disabled) }}
      disabled={disabled}
      hitSlop={(size.touchMin - 44) / 2}
      onPress={onPress}
      style={[styles.bouton, carre && styles.carre, actif && styles.boutonActif]}
    >
      <IconeBouton size={20} color={actif ? brand.nightCongo : '#FFFFFF'} weight={actif ? 'fill' : 'bold'} />
    </Pression>
  );
}

const useStyles = creerStyles(() => ({
  bouton: {
    width: 44,
    height: 44,
    borderRadius: radius.full,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  carre: { borderRadius: radius.md },
  boutonActif: { backgroundColor: brand.yellowKivu },
}));
