import { View } from 'react-native';
import { creerStyles, radius, space, useTheme } from '@/theme';
import { Pression } from './Pression';
import { Texte } from './Texte';
import type { Icone } from './icones';

interface PropsAction {
  libelle: string;
  icone: Icone;
  onPress: () => void;
  /** `nuit` : posée sur la carte de solde, sombre dans les deux thèmes. */
  style?: 'neutre' | 'principal' | 'nuit';
  desactive?: boolean;
}

/** Raccourci vers une opération : une icône et son nom dessous. */
export function ActionRonde({ libelle, icone: IconeAction, onPress, style = 'neutre', desactive }: PropsAction) {
  const styles = useStyles();
  const { couleurs } = useTheme();
  const couleur = { neutre: couleurs.text, principal: couleurs.onPrimary, nuit: couleurs.onBrand }[style];
  return (
    <Pression
      accessibilityLabel={libelle}
      accessibilityState={{ disabled: Boolean(desactive) }}
      disabled={desactive}
      onPress={onPress}
      style={[styles.action, desactive && styles.desactivee]}
    >
      <View style={[styles.fond, styles[style]]}>
        <IconeAction size={24} color={couleur} weight={style === 'nuit' ? 'regular' : 'bold'} />
      </View>
      <Texte variante="label" couleur={style === 'nuit' ? 'onBrand' : 'text'} numberOfLines={1}>
        {libelle}
      </Texte>
    </Pression>
  );
}

const useStyles = creerStyles(({ couleurs }) => ({
  action: { flex: 1, alignItems: 'center', gap: space[1] },
  desactivee: { opacity: 0.45 },
  fond: { width: 52, height: 52, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  neutre: { backgroundColor: couleurs.surface2 },
  principal: { backgroundColor: couleurs.primary },
  nuit: { backgroundColor: 'rgba(255,255,255,0.12)' },
}));
