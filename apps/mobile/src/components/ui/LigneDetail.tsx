import type { ReactNode } from 'react';
import { View } from 'react-native';
import { creerStyles, space } from '@/theme';
import { Texte } from './Texte';

interface PropsLigneDetail {
  libelle: string;
  valeur: string;
  /** Fait ressortir un total. */
  fort?: boolean;
  /** Après la valeur, par exemple un bouton pour la copier. */
  fin?: ReactNode;
  derniere?: boolean;
}

/** Ligne d'un récapitulatif : le libellé à gauche, la valeur à droite. */
export function LigneDetail({ libelle, valeur, fort = false, fin, derniere = false }: PropsLigneDetail) {
  const styles = useStyles();
  return (
    <View style={[styles.ligne, !derniere && styles.separateur]}>
      <View accessible style={styles.textes}>
        <Texte variante="bodySmall" couleur="text2">
          {libelle}
        </Texte>
        <Texte variante="bodySmall" style={[styles.valeur, fort && styles.forte]}>
          {valeur}
        </Texte>
      </View>
      {fin}
    </View>
  );
}

const useStyles = creerStyles(({ couleurs }) => ({
  ligne: { minHeight: 44, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: space[1] },
  separateur: { borderBottomWidth: 1, borderBottomColor: couleurs.divider },
  textes: { flex: 1, flexDirection: 'row', justifyContent: 'space-between', gap: space[3] },
  valeur: { flexShrink: 1, textAlign: 'right', fontFamily: 'Figtree_600SemiBold' },
  forte: { fontFamily: 'Figtree_800ExtraBold', fontSize: 15 },
}));
