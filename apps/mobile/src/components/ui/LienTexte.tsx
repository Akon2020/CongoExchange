import type { ThemeColors } from '@/theme';
import { Pression } from './Pression';
import { Texte } from './Texte';

interface PropsLien {
  libelle: string;
  onPress: () => void;
  couleur?: keyof ThemeColors;
  desactive?: boolean;
  /** Nom lu par les lecteurs d'écran, s'il faut préciser le libellé. */
  nom?: string;
}

/** Action secondaire écrite comme un lien. */
export function LienTexte({ libelle, onPress, couleur = 'primaryText', desactive = false, nom }: PropsLien) {
  return (
    <Pression
      accessibilityLabel={nom ?? libelle}
      accessibilityState={{ disabled: desactive }}
      disabled={desactive}
      hitSlop={14}
      onPress={onPress}
    >
      <Texte variante="label" couleur={desactive ? 'text3' : couleur} style={{ fontSize: 14, lineHeight: 20 }}>
        {libelle}
      </Texte>
    </Pression>
  );
}
