import * as Haptics from 'expo-haptics';
import type { Tabs } from 'expo-router/js-tabs';
import { Fragment, useState, type ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform, View } from 'react-native';
import { Pression } from '@/components/ui/Pression';
import { Texte } from '@/components/ui/Texte';
import {
  ArrowsLeftRightIcon,
  ChartLineUpIcon,
  HouseIcon,
  UserIcon,
  WalletIcon,
} from '@/components/ui/icones';
import { useEspaceBarre } from '@/hooks/useEspaceBarre';
import { creerStyles, elevation, radius, size, space, useTheme } from '@/theme';
import { FeuilleEchanger } from './FeuilleEchanger';

export const ONGLETS = [
  { route: 'index', cle: 'accueil', icone: HouseIcon },
  { route: 'marches', cle: 'marches', icone: ChartLineUpIcon },
  { route: 'portefeuille', cle: 'portefeuille', icone: WalletIcon },
  { route: 'profil', cle: 'profil', icone: UserIcon },
] as const;

type PropsBarre = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

// Les libellés tiennent dans une largeur fixe : on limite l'agrandissement du texte système.
const AGRANDISSEMENT_MAX = 1.2;

/** Hauteur dont le bouton « Échanger » dépasse de la barre. */
const DEPASSEMENT = 17;

export function BarreOnglets({ state, emitter, navigateToTab }: PropsBarre) {
  const styles = useStyles();
  const { couleurs, sombre } = useTheme();
  const { t } = useTranslation();
  const { marge } = useEspaceBarre();
  const [feuilleOuverte, setFeuilleOuverte] = useState(false);
  const routeActive = state.routes[state.index];

  const ouvrirFeuille = () => {
    if (Platform.OS !== 'web') void Haptics.selectionAsync();
    setFeuilleOuverte(true);
  };

  const ouvrirOnglet = (nom: string) => {
    const cible = state.routes.find((route) => route.name === nom)?.key;
    if (!cible) return;
    const { defaultPrevented } = emitter.emit({
      type: 'tabPress',
      target: cible,
      canPreventDefault: true,
    });
    if (!defaultPrevented && cible !== routeActive?.key) navigateToTab(cible);
  };

  return (
    <>
      <View accessibilityRole="tablist" style={[styles.conteneur, { bottom: marge }]}>
        <View style={styles.barre} />
        {ONGLETS.map(({ route, cle, icone: IconeOnglet }, i) => {
          const actif = routeActive?.name === route;
          const couleurActive = sombre ? couleurs.primary : couleurs.text;
          return (
            <Fragment key={route}>
              {i === 2 && (
                <Pression onPress={ouvrirFeuille} style={styles.onglet}>
                  <View style={styles.boutonCentral}>
                    <ArrowsLeftRightIcon size={26} color={couleurs.onPrimary} weight="bold" />
                  </View>
                  <Texte
                    maxFontSizeMultiplier={AGRANDISSEMENT_MAX}
                    numberOfLines={1}
                    style={[styles.libelle, styles.libelleActif]}
                  >
                    {t('navigation.echanger')}
                  </Texte>
                </Pression>
              )}
              <Pression
                accessibilityRole="tab"
                accessibilityState={{ selected: actif }}
                onPress={() => ouvrirOnglet(route)}
                style={styles.onglet}
              >
                <View style={[styles.fondIcone, actif && styles.fondIconeActif]}>
                  <IconeOnglet
                    size={24}
                    color={actif ? couleurActive : couleurs.text3}
                    weight={actif ? 'fill' : 'regular'}
                  />
                </View>
                <Texte
                  maxFontSizeMultiplier={AGRANDISSEMENT_MAX}
                  numberOfLines={1}
                  couleur={actif ? 'text' : 'text3'}
                  style={[styles.libelle, actif && styles.libelleActif]}
                >
                  {t(`navigation.${cle}`)}
                </Texte>
              </Pression>
            </Fragment>
          );
        })}
      </View>
      <FeuilleEchanger ouverte={feuilleOuverte} surFermeture={() => setFeuilleOuverte(false)} />
    </>
  );
}

const useStyles = creerStyles(({ couleurs, sombre }) => ({
  // Android ignore les appuis hors du parent : le conteneur englobe le bouton surélevé.
  conteneur: {
    position: 'absolute',
    left: size.navBarInset,
    right: size.navBarInset,
    height: size.navBar + DEPASSEMENT,
    paddingHorizontal: space[0],
    flexDirection: 'row',
    pointerEvents: 'box-none',
  },
  barre: {
    position: 'absolute',
    top: DEPASSEMENT,
    bottom: 0,
    left: 0,
    right: 0,
    borderRadius: radius.xl,
    // Fond opaque : l'ombre d'Android traverserait un fond translucide.
    backgroundColor: couleurs.surface,
    ...elevation.level2,
    ...(sombre && { borderWidth: 1, borderColor: couleurs.border }),
  },
  onglet: { flex: 1, alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 10 },
  fondIcone: {
    width: 52,
    height: 30,
    marginBottom: 4,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fondIconeActif: { backgroundColor: couleurs.primarySoft },
  libelle: { fontFamily: 'Figtree_500Medium', fontSize: 12, lineHeight: 16 },
  libelleActif: { fontFamily: 'Figtree_700Bold' },
  boutonCentral: {
    position: 'absolute',
    top: 0,
    width: 60,
    height: 60,
    borderRadius: radius.lg,
    borderWidth: 4,
    borderColor: couleurs.bg,
    backgroundColor: couleurs.primary,
    boxShadow: '0 6px 16px rgba(255, 199, 0, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
