import { isValidElement, type ReactElement, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Texte } from '@/components/ui/Texte';
import type { Icone } from '@/components/ui/icones';
import { creerStyles, radius, space, useTheme, type ThemeColors } from '@/theme';

type Ton = 'neutre' | 'marque' | 'succes' | 'information' | 'attention' | 'danger';

const TONS: Record<Ton, { fond?: keyof ThemeColors; couleur: keyof ThemeColors }> = {
  neutre: { couleur: 'text2' },
  marque: { fond: 'primarySoft', couleur: 'primaryText' },
  succes: { fond: 'successSoft', couleur: 'success' },
  information: { fond: 'infoSoft', couleur: 'info' },
  attention: { fond: 'warningSoft', couleur: 'warning' },
  danger: { fond: 'dangerSoft', couleur: 'danger' },
};

interface PropsEcranEtat {
  /** Icône dans son disque de couleur, ou visuel libre à sa place. */
  icone: Icone | ReactElement;
  ton?: Ton;
  titre: string;
  texte: ReactNode;
  /** Précision sous le texte, par exemple l'heure de déblocage. */
  note?: string;
  /** Carte sous le texte, sur toute la largeur. */
  carte?: ReactNode;
  /** Boutons placés en bas de l'écran. */
  children: ReactNode;
}

/** État qui occupe tout l'écran : lien introuvable, erreur, maintenance. */
export function EcranEtat({ icone, ton = 'neutre', titre, texte, note, carte, children }: PropsEcranEtat) {
  const styles = useStyles();
  const { top, bottom } = useSafeAreaInsets();
  return (
    <View style={[styles.ecran, { paddingTop: top, paddingBottom: Math.max(bottom, space[4]) }]}>
      <ScrollView contentContainerStyle={styles.contenu}>
        <View style={styles.contour}>
          <View style={styles.disque}>
            {isValidElement(icone) ? icone : <IconeCentree icone={icone as Icone} ton={ton} />}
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
        {carte && <View style={styles.carte}>{carte}</View>}
      </ScrollView>
      <View style={styles.pied}>{children}</View>
    </View>
  );
}

function IconeCentree({ icone: IconeEtat, ton }: { icone: Icone; ton: Ton }) {
  const styles = useStyles();
  const { couleurs } = useTheme();
  const { fond, couleur } = TONS[ton];
  return (
    <View style={[styles.centre, fond && { backgroundColor: couleurs[fond] }]}>
      <IconeEtat size={44} color={couleurs[couleur]} weight="fill" />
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
  carte: { alignSelf: 'stretch', marginTop: space[2], marginHorizontal: space.screenPadding - space[6] },
  pied: { paddingHorizontal: space.screenPadding, gap: space[2] },
}));
