import type { ReactNode } from 'react';
import { Modal, ScrollView, View } from 'react-native';
import { creerStyles, radius, space, useTheme } from '@/theme';
import { Texte } from './Texte';
import type { Icone } from './icones';

interface PropsDialogue {
  ouvert: boolean;
  surFermeture: () => void;
  icone: Icone;
  ton?: 'marque' | 'danger';
  titre: string;
  texte: string;
  /** Boutons. */
  children: ReactNode;
}

/** Question ou information qui demande une réponse avant de continuer. */
export function Dialogue({ ouvert, surFermeture, icone: IconeDialogue, ton = 'marque', titre, texte, children }: PropsDialogue) {
  const styles = useStyles();
  const { couleurs } = useTheme();
  const danger = ton === 'danger';
  return (
    <Modal
      visible={ouvert}
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={surFermeture}
    >
      <ScrollView contentContainerStyle={styles.voile} style={styles.fond}>
        <View accessibilityViewIsModal accessibilityRole="alert" style={styles.boite}>
          <View style={[styles.disque, danger && styles.disqueDanger]}>
            <IconeDialogue size={26} color={danger ? couleurs.danger : couleurs.primaryText} weight={danger ? 'regular' : 'fill'} />
          </View>
          <Texte variante="h3" centre accessibilityRole="header">
            {titre}
          </Texte>
          <Texte variante="bodySmall" couleur="text2" centre>
            {texte}
          </Texte>
          <View style={styles.actions}>{children}</View>
        </View>
      </ScrollView>
    </Modal>
  );
}

const useStyles = creerStyles(({ couleurs }) => ({
  fond: { backgroundColor: couleurs.scrim },
  voile: { flexGrow: 1, justifyContent: 'center', padding: space[5] },
  boite: {
    padding: space[5],
    borderRadius: radius.xl,
    backgroundColor: couleurs.bgElevated,
    alignItems: 'center',
    gap: space[2],
  },
  disque: {
    width: 60,
    height: 60,
    marginBottom: space[0],
    borderRadius: radius.full,
    backgroundColor: couleurs.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disqueDanger: { backgroundColor: couleurs.dangerSoft },
  actions: { alignSelf: 'stretch', marginTop: space[1], gap: space[1] },
}));
