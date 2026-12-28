import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { KeyboardAvoidingView, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BoutonRond } from '@/components/ui/Bouton';
import { Texte } from '@/components/ui/Texte';
import { ArrowLeftIcon } from '@/components/ui/icones';
import { useEspaceBarre } from '@/hooks/useEspaceBarre';
import { creerStyles, size, space } from '@/theme';
import { BandeauHorsConnexion } from './BandeauHorsConnexion';
import { BandeauMaintenance } from './BandeauMaintenance';

interface PropsOnglet {
  titre: string;
  children: ReactNode;
}

/** Écran d'un des quatre onglets : titre à gauche, contenu qui passe sous la barre flottante. */
export function EcranOnglet({ titre, children }: PropsOnglet) {
  const styles = useStyles();
  const { top } = useSafeAreaInsets();
  const { hauteurTotale } = useEspaceBarre();
  return (
    <View style={[styles.ecran, { paddingTop: top }]}>
      <View style={styles.entete}>
        <Texte variante="h2" accessibilityRole="header" style={styles.titreOnglet}>
          {titre}
        </Texte>
      </View>
      <ScrollView
        contentContainerStyle={[styles.contenu, { paddingBottom: hauteurTotale + space[5] }]}
      >
        <BandeauHorsConnexion />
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
  /** À droite de la barre du haut. */
  fin?: ReactNode;
  children: ReactNode;
  /** Boutons qui restent visibles en bas, au-dessus du clavier. */
  pied?: ReactNode;
}

/** Écran ouvert par-dessus les onglets : bouton retour et titre centré. */
export function EcranEmpile({ titre, surRetour = revenir, fin, children, pied }: PropsEcranEmpile) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { top, bottom } = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.ecran, { paddingTop: top }]}>
      <View style={styles.entete}>
        {surRetour ? (
          <BoutonRond libelle={t('commun.retour')} icone={ArrowLeftIcon} onPress={surRetour} />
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
        style={styles.defilement}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.contenu, { paddingBottom: pied ? space[3] : bottom + space[5] }]}
      >
        <BandeauHorsConnexion />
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
