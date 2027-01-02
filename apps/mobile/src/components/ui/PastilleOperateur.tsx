import { View } from 'react-native';
import { brand, useTheme } from '@/theme';
import { Texte } from './Texte';

/** Clarté perçue d'une couleur `#RRGGBB`, de 0 à 255. */
function clarte(couleur: string): number {
  const [rouge = 0, vert = 0, bleu = 0] = (couleur.slice(1).match(/../g) ?? []).map((octet) => parseInt(octet, 16));
  return 0.299 * rouge + 0.587 * vert + 0.114 * bleu;
}

/** Initiale d'un opérateur sur sa couleur de marque. Le nom est toujours écrit à côté. */
export function PastilleOperateur({ nom, couleur, taille = 40 }: { nom: string; couleur: string | null; taille?: number }) {
  const { couleurs } = useTheme();
  const encre = !couleur ? couleurs.text : clarte(couleur) > 165 ? brand.nightCongo : '#FFFFFF';
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        width: taille,
        height: taille,
        borderRadius: taille / 2,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: couleur ?? couleurs.surface3,
      }}
    >
      <Texte
        allowFontScaling={false}
        style={{ color: encre, fontFamily: 'Figtree_700Bold', fontSize: taille * 0.4, lineHeight: taille * 0.55 }}
      >
        {nom.charAt(0).toUpperCase()}
      </Texte>
    </View>
  );
}
