import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BoutonRond } from '@/components/ui/Bouton';
import { Texte } from '@/components/ui/Texte';
import { ArrowLeftIcon } from '@/components/ui/icones';
import { useEspaceBarre } from '@/hooks/useEspaceBarre';
import { creerStyles, size, space } from '@/theme';
import { BandeauHorsConnexion } from './BandeauHorsConnexion';

interface PropsEcran {
  titre: string;
  children: ReactNode;
}

/** Écran d'un des quatre onglets : titre à gauche, contenu qui passe sous la barre flottante. */
export function EcranOnglet({ titre, children }: PropsEcran) {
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
        {children}
      </ScrollView>
    </View>
  );
}

/** Écran ouvert par-dessus les onglets : bouton retour et titre centré. */
export function EcranEmpile({ titre, children }: PropsEcran) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { top, bottom } = useSafeAreaInsets();
  return (
    <View style={[styles.ecran, { paddingTop: top }]}>
      <View style={styles.entete}>
        <BoutonRond
          libelle={t('commun.retour')}
          icone={ArrowLeftIcon}
          // Ouvert par un lien, l'écran n'a pas de précédent : on revient à l'accueil.
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        />
        <Texte variante="h3" accessibilityRole="header" centre style={styles.titreEmpile}>
          {titre}
        </Texte>
        <View style={styles.equilibre} />
      </View>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.contenu, { paddingBottom: bottom + space[5] }]}
      >
        <BandeauHorsConnexion />
        {children}
      </ScrollView>
    </View>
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
  equilibre: { width: 44 },
  contenu: { paddingHorizontal: space.screenPadding, paddingTop: space[0], gap: space.cardGap },
}));
