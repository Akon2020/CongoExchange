import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Texte } from '@/components/ui/Texte';
import type { Icone } from '@/components/ui/icones';
import { creerStyles, radius, space, useTheme, type ThemeColors } from '@/theme';

type Ton = 'neutre' | 'marque' | 'succes' | 'danger';

const TONS: Record<Ton, { fond?: keyof ThemeColors; couleur: keyof ThemeColors }> = {
  neutre: { couleur: 'text2' },
  marque: { fond: 'primarySoft', couleur: 'primaryText' },
  succes: { fond: 'successSoft', couleur: 'success' },
  danger: { fond: 'dangerSoft', couleur: 'danger' },
};

interface PropsEcranEtat {
  icone: Icone;
  ton?: Ton;
  titre: string;
  texte: string;
  /** Précision sous le texte, par exemple l'heure de déblocage. */
  note?: string;
  /** Boutons placés en bas de l'écran. */
  children: ReactNode;
}

/** État qui occupe tout l'écran : lien introuvable, erreur, maintenance. */
export function EcranEtat({ icone: IconeEtat, ton = 'neutre', titre, texte, note, children }: PropsEcranEtat) {
  const styles = useStyles();
  const { couleurs } = useTheme();
  const { top, bottom } = useSafeAreaInsets();
  const { fond, couleur } = TONS[ton];
  return (
    <View style={[styles.ecran, { paddingTop: top, paddingBottom: Math.max(bottom, space[4]) }]}>
      <ScrollView contentContainerStyle={styles.contenu}>
        <View style={styles.contour}>
          <View style={styles.disque}>
            <View style={[styles.centre, fond && { backgroundColor: couleurs[fond] }]}>
              <IconeEtat size={44} color={couleurs[couleur]} weight="fill" />
            </View>
          </View>
        </View>
        <Texte variante="h1" centre accessibilityRole="header">
          {titre}
        </Texte>
        <Texte couleur="text2" centre>
          {texte}
        </Texte>
        {note && (
          <Texte variante="caption" couleur="text3" centre>
            {note}
          </Texte>
        )}
      </ScrollView>
      <View style={styles.pied}>{children}</View>
    </View>
  );
}

const useStyles = creerStyles(({ couleurs }) => ({
  ecran: { flex: 1, backgroundColor: couleurs.bg },
  contenu: {
    alignItems: 'center',
    gap: space[2],
    paddingHorizontal: space[6],
    paddingTop: 112,
    paddingBottom: space[5],
  },
  contour: {
    marginBottom: space[0],
    padding: 13,
    borderRadius: radius.full,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: couleurs.border,
  },
  disque: {
    width: 150,
    height: 150,
    borderRadius: radius.full,
    backgroundColor: couleurs.surface2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centre: {
    width: 96,
    height: 96,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pied: { paddingHorizontal: space.screenPadding, gap: space[2] },
}));
