import { router, type Href } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, useWindowDimensions, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bouton } from '@/components/ui/Bouton';
import { LienTexte } from '@/components/ui/LienTexte';
import { Symbole } from '@/components/ui/Symbole';
import { Texte } from '@/components/ui/Texte';
import { ILLUSTRATIONS } from '@/features/auth/IllustrationsPresentation';
import { usePays } from '@/features/configuration/useParametres';
import { usePreferences } from '@/services/preferences';
import { creerStyles, radius, size, space } from '@/theme';

const PAGES = ['acheter', 'suivre', 'inviter'] as const;
const DERNIERE = PAGES.length - 1;

/** Vue une seule fois, au premier lancement. */
export default function EcranPresentation() {
  const styles = useStyles();
  const { t } = useTranslation();
  const { top, bottom } = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const defilement = useRef<ScrollViewInstance>(null);
  const [page, setPage] = useState(0);
  const pays = usePays().data?.length ?? t('presentation.plusieurs');

  const aller = (cible: number) => {
    setPage(cible);
    defilement.current?.scrollTo({ x: cible * width });
  };
  const terminer = (cible: Href) => {
    // Les autres écrans restent fermés tant que la présentation n'a pas été vue.
    usePreferences.setState({ presentationVue: true });
    router.replace(cible);
  };

  return (
    <View style={[styles.ecran, { paddingTop: top, paddingBottom: Math.max(bottom, space[4]) }]}>
      <View style={styles.entete}>
        <Symbole taille={28} />
        <Texte variante="subtitle" style={styles.marque}>
          Congo Exchange
        </Texte>
        {page < DERNIERE && (
          <LienTexte libelle={t('presentation.passer')} couleur="text2" onPress={() => aller(DERNIERE)} />
        )}
      </View>
      <ScrollView
        ref={defilement}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={({ nativeEvent }) => setPage(Math.round(nativeEvent.contentOffset.x / width))}
        style={styles.pages}
      >
        {PAGES.map((nom, i) => {
          const Illustration = ILLUSTRATIONS[nom];
          return (
            <ScrollView
              key={nom}
              // Les pages voisines restent en mémoire, mais ne doivent pas être lues.
              accessibilityElementsHidden={i !== page}
              importantForAccessibility={i === page ? 'auto' : 'no-hide-descendants'}
              style={{ width }}
              contentContainerStyle={styles.page}
            >
              <Illustration />
              <View
                accessible
                accessibilityLabel={t('presentation.position', { page: i + 1, total: PAGES.length })}
                style={styles.points}
              >
                {PAGES.map((point, j) => (
                  <View key={point} style={[styles.point, j === i && styles.pointActif]} />
                ))}
              </View>
              <Texte variante="h1" centre accessibilityRole="header">
                {t(`presentation.pages.${nom}.titre`)}
              </Texte>
              <Texte couleur="text2" centre>
                {t(`presentation.pages.${nom}.texte`, { pays })}
              </Texte>
            </ScrollView>
          );
        })}
      </ScrollView>
      <View style={styles.pied}>
        {page < DERNIERE ? (
          <Bouton libelle={t('presentation.suivant')} onPress={() => aller(page + 1)} />
        ) : (
          <>
            <Bouton libelle={t('authentification.creerCompte')} onPress={() => terminer('/inscription')} />
            <Bouton
              libelle={t('presentation.dejaCompte')}
              variante="secondaire"
              onPress={() => terminer('/connexion')}
            />
          </>
        )}
      </View>
    </View>
  );
}

const useStyles = creerStyles(({ couleurs }) => ({
  ecran: { flex: 1, backgroundColor: couleurs.bg },
  entete: {
    minHeight: size.topBar,
    paddingHorizontal: space.screenPadding,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[1],
  },
  marque: { flex: 1, fontFamily: 'Figtree_700Bold' },
  pages: { flex: 1 },
  page: { flexGrow: 1, paddingTop: space[6], paddingHorizontal: space[5], paddingBottom: space[4], gap: space[2] },
  points: { flexDirection: 'row', justifyContent: 'center', gap: space[1], marginVertical: space[3] },
  point: { width: 8, height: 8, borderRadius: radius.full, backgroundColor: couleurs.surface3 },
  pointActif: { width: 22, backgroundColor: couleurs.primary },
  pied: { paddingHorizontal: space.screenPadding, paddingTop: space[1], gap: space[1] },
}));
