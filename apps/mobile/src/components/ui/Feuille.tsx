import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetScrollView,
  type BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet';
import { useEffect, useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { BackHandler, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { creerStyles, radius, space } from '@/theme';
import { BoutonRond } from './Bouton';
import { Texte } from './Texte';
import { XIcon } from './icones';

interface PropsFeuille {
  ouverte: boolean;
  /** Appelé quand la personne ferme la feuille, pas quand `ouverte` devient faux. */
  surFermeture: () => void;
  titre: string;
  /** Hauteur fixe, en part de l'écran. Sans elle, la feuille prend la taille de son contenu. */
  hauteur?: `${number}%`;
  children: ReactNode;
}

const ArrierePlan = (props: BottomSheetBackdropProps) => (
  <BottomSheetBackdrop {...props} appearsOnIndex={0} disappearsOnIndex={-1} />
);

export function Feuille({ ouverte, surFermeture, titre, hauteur, children }: PropsFeuille) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { bottom, top } = useSafeAreaInsets();
  const feuille = useRef<BottomSheetModal>(null);
  const fermeeParApplication = useRef(false);

  useEffect(() => {
    if (!ouverte) return;
    const presentee = feuille.current;
    fermeeParApplication.current = false;
    presentee?.present();
    // Le bouton retour d'Android ferme la feuille au lieu de quitter l'écran.
    const abonnement = BackHandler.addEventListener('hardwareBackPress', () => {
      presentee?.dismiss();
      return true;
    });
    return () => {
      abonnement.remove();
      fermeeParApplication.current = true;
      presentee?.dismiss();
    };
  }, [ouverte]);

  return (
    <BottomSheetModal
      ref={feuille}
      // Sinon iOS lit la feuille comme un seul élément et ses boutons deviennent inaccessibles.
      accessible={false}
      topInset={top}
      {...(hauteur ? { snapPoints: [hauteur], enableDynamicSizing: false } : {})}
      backdropComponent={ArrierePlan}
      backgroundStyle={styles.fond}
      handleIndicatorStyle={styles.poignee}
      onDismiss={() => {
        if (!fermeeParApplication.current) surFermeture();
      }}
    >
      <BottomSheetScrollView
        accessibilityViewIsModal
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.contenu, { paddingBottom: bottom + space[4] }]}
      >
        <View style={styles.entete}>
          <Texte variante="h3" accessibilityRole="header" style={styles.titre}>
            {titre}
          </Texte>
          <BoutonRond libelle={t('commun.fermer')} icone={XIcon} taille={36} onPress={surFermeture} />
        </View>
        {children}
      </BottomSheetScrollView>
    </BottomSheetModal>
  );
}

const useStyles = creerStyles(({ couleurs }) => ({
  fond: { backgroundColor: couleurs.bgElevated, borderRadius: radius.xl },
  poignee: { width: 40, backgroundColor: couleurs.border },
  contenu: { paddingHorizontal: space.screenPadding },
  entete: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    marginBottom: space[3],
  },
  titre: { flex: 1 },
}));
