import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, RefreshControl, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BoutonRond } from '@/components/ui/Bouton';
import { Texte } from '@/components/ui/Texte';
import { ArrowLeftIcon, XIcon } from '@/components/ui/icones';
import { useEspaceBarre } from '@/hooks/useEspaceBarre';
import { clientRequetes } from '@/services/reseau';
import { creerStyles, size, space, useTheme } from '@/theme';
import { BandeauHorsConnexion } from './BandeauHorsConnexion';
import { BandeauMaintenance } from './BandeauMaintenance';

interface PropsOnglet {
  titre: string;
  /** Remplace le titre écrit dans la barre du haut. */
  entete?: ReactNode;
  /** À droite de la barre du haut. */
  fin?: ReactNode;
  /** Moment de la dernière lecture des données affichées, rappelé hors connexion. */
  dateDonnees?: number;
  children: ReactNode;
}

/** Tirer l'écran vers le bas relit tout ce qu'il affiche. */
function useActualisation() {
  const { couleurs } = useTheme();
  const [enCours, setEnCours] = useState(false);
  const actualiser = async () => {
    setEnCours(true);
    await clientRequetes.refetchQueries({ type: 'active' });
    setEnCours(false);
  };
  return (
    <RefreshControl
      refreshing={enCours}
      onRefresh={() => void actualiser()}
      tintColor={couleurs.primary}
      colors={[couleurs.onPrimary]}
      progressBackgroundColor={couleurs.primary}
    />
  );
}

/** Écran d'un des quatre onglets : titre à gauche, contenu qui passe sous la barre flottante. */
export function EcranOnglet({ titre, entete, fin, dateDonnees, children }: PropsOnglet) {
  const styles = useStyles();
  const actualisation = useActualisation();
  const { top } = useSafeAreaInsets();
  const { hauteurTotale } = useEspaceBarre();
  return (
    <View style={[styles.ecran, { paddingTop: top }]}>
      <View style={styles.entete}>
        {entete ?? (
          <Texte variante="h2" accessibilityRole="header" style={styles.titreOnglet}>
            {titre}
          </Texte>
        )}
        {fin}
      </View>
      <ScrollView
        refreshControl={actualisation}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.contenu, { paddingBottom: hauteurTotale + space[5] }]}
      >
        <BandeauHorsConnexion dateDonnees={dateDonnees} />
        <BandeauMaintenance />
        {children}
      </ScrollView>
    </View>
  );
}

/** Revient à l'écran précédent. Ouvert par un lien, l'écran n'en a pas : on revient à l'accueil. */
export const revenir = () => (router.canGoBack() ? router.back() : router.replace('/'));

interface PropsEcranEmpile {
  titre?: string;
  /** Remplace le retour à l'écran précédent. `null` retire le bouton. */
  surRetour?: (() => void) | null;
  /** Une croix à la place de la flèche, au début d'un parcours. */
  fermeture?: boolean;
  /** À droite de la barre du haut. */
  fin?: ReactNode;
  children: ReactNode;
  /** Boutons qui restent visibles en bas, au-dessus du clavier. */
  pied?: ReactNode;
  dateDonnees?: number;
  /** Appelé en approchant du bas de l'écran, pour lire la suite d'une liste. */
  surFin?: () => void;
}

/** Distance du bas, en points, à partir de laquelle la suite se charge. */
const APPROCHE = 400;

/** Écran ouvert par-dessus les onglets : bouton retour et titre centré. */
export function EcranEmpile({
  titre,
  surRetour = revenir,
  fermeture = false,
  fin,
  children,
  pied,
  dateDonnees,
  surFin,
}: PropsEcranEmpile) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { top, bottom } = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.ecran, { paddingTop: top }]}>
      <View style={styles.entete}>
        {surRetour ? (
          <BoutonRond
            libelle={t(fermeture ? 'commun.fermer' : 'commun.retour')}
            icone={fermeture ? XIcon : ArrowLeftIcon}
            onPress={surRetour}
          />
        ) : (
          <View style={styles.equilibre} />
        )}
        {titre ? (
          <Texte variante="h3" accessibilityRole="header" centre style={styles.titreEmpile}>
            {titre}
          </Texte>
        ) : (
          <View style={styles.titreEmpile} />
        )}
        {fin ?? <View style={styles.equilibre} />}
      </View>
      <ScrollView
        testID="defilement"
        style={styles.defilement}
        scrollEventThrottle={100}
        onScroll={({ nativeEvent: { contentOffset, contentSize, layoutMeasurement } }) => {
          if (contentOffset.y + layoutMeasurement.height > contentSize.height - APPROCHE) surFin?.();
        }}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.contenu, { paddingBottom: pied ? space[3] : bottom + space[5] }]}
      >
        <BandeauHorsConnexion dateDonnees={dateDonnees} />
        {children}
      </ScrollView>
      {pied && <View style={[styles.pied, { paddingBottom: Math.max(bottom, space[4]) }]}>{pied}</View>}
    </KeyboardAvoidingView>
  );
}

const useStyles = creerStyles(({ couleurs }) => ({
  ecran: { flex: 1, backgroundColor: couleurs.bg },
  entete: {
    minHeight: size.topBar,
    paddingHorizontal: space[3],
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[1],
  },
  titreOnglet: { flex: 1, paddingHorizontal: space[0] },
  titreEmpile: { flex: 1 },
  equilibre: { width: 44, height: 44 },
  defilement: { flex: 1 },
  pied: { paddingHorizontal: space.screenPadding, paddingTop: space[1], gap: space[2] },
  contenu: { paddingHorizontal: space.screenPadding, paddingTop: space[0], gap: space.cardGap },
}));
