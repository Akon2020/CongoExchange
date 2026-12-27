import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { creerStyles, radius, space, typography } from '@/theme';
import { Texte } from './Texte';

const LONGUEUR = 6;

interface PropsSaisieCode {
  libelle: string;
  valeur: string;
  surChangement: (valeur: string) => void;
  erreur?: boolean;
  desactive?: boolean;
  /** Faux quand d'autres informations sont à lire avant la saisie. */
  ouvrirClavier?: boolean;
}

/** Six cases dessinées sous un seul champ transparent : le collage et le remplissage automatique fonctionnent. */
export function SaisieCode({
  libelle,
  valeur,
  surChangement,
  erreur = false,
  desactive = false,
  ouvrirClavier = true,
}: PropsSaisieCode) {
  const styles = useStyles();
  const [actif, setActif] = useState(false);
  return (
    <View>
      <View style={styles.cases} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {Array.from({ length: LONGUEUR }, (_, i) => (
          <View
            key={i}
            style={[
              styles.case,
              valeur[i] !== undefined && styles.remplie,
              actif && i === Math.min(valeur.length, LONGUEUR - 1) && styles.active,
              erreur && styles.erreur,
            ]}
          >
            <Texte variante="h2">{valeur[i] ?? ''}</Texte>
          </View>
        ))}
      </View>
      <TextInput
        value={valeur}
        onChangeText={(texte) => surChangement(texte.replace(/\D/g, '').slice(0, LONGUEUR))}
        editable={!desactive}
        accessibilityLabel={libelle}
        keyboardType="number-pad"
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        autoFocus={ouvrirClavier}
        caretHidden
        onFocus={() => setActif(true)}
        onBlur={() => setActif(false)}
        style={styles.saisie}
      />
    </View>
  );
}

const useStyles = creerStyles(({ couleurs }) => ({
  cases: { flexDirection: 'row', justifyContent: 'space-between', gap: space[1] },
  case: {
    flex: 1,
    maxWidth: 56,
    height: 60,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: 'transparent',
    backgroundColor: couleurs.surface2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  remplie: { borderColor: couleurs.border, backgroundColor: couleurs.surface },
  active: { borderColor: couleurs.primary, backgroundColor: couleurs.bgElevated },
  erreur: { borderColor: couleurs.danger },
  // Le champ couvre les cases, sans rien afficher : elles montrent déjà les chiffres.
  saisie: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    color: 'transparent',
    backgroundColor: 'transparent',
    fontSize: typography.body.fontSize,
  },
}));
