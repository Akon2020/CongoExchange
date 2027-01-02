import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Linking from 'expo-linking';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState, Modal, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bouton } from '@/components/ui/Bouton';
import { BoutonSombre } from '@/components/ui/BoutonSombre';
import { Texte } from '@/components/ui/Texte';
import { XIcon } from '@/components/ui/icones';
import { brand, creerStyles, radius, size, space } from '@/theme';
import { lireQrAdresse } from '@/utils/adresses';

interface PropsLecteur {
  surLecture: (adresse: string) => void;
  surFermeture: () => void;
}

/** Lit l'adresse d'un portefeuille dans un QR code. Même présentation que les photos d'identité. */
export function LecteurQr({ surLecture, surFermeture }: PropsLecteur) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { top, bottom } = useSafeAreaInsets();
  const [permission, demander, relire] = useCameraPermissions();
  const [absente, setAbsente] = useState(false);
  // La caméra signale le même code plusieurs fois par seconde.
  const lu = useRef(false);

  const jamaisDemandee = permission?.status === 'undetermined';
  useEffect(() => {
    if (jamaisDemandee) void demander();
  }, [jamaisDemandee, demander]);
  useEffect(() => {
    // L'autorisation a pu être donnée dans les réglages du téléphone.
    const abonnement = AppState.addEventListener('change', (nouvel) => {
      if (nouvel === 'active') void relire();
    });
    return () => abonnement.remove();
  }, [relire]);

  const refusee = permission?.status === 'denied';
  const probleme = refusee ? 'refusee' : absente ? 'absente' : null;
  return (
    <Modal visible animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={surFermeture}>
      <View style={[styles.ecran, { paddingTop: top, paddingBottom: Math.max(bottom, space[4]) }]}>
        <StatusBar style="light" />
        <View style={styles.entete}>
          <BoutonSombre libelle={t('commun.fermer')} icone={XIcon} onPress={surFermeture} />
          <Texte variante="h3" centre accessibilityRole="header" style={[styles.clair, styles.titre]}>
            {t('echange.qr.titre')}
          </Texte>
          <View style={styles.equilibre} />
        </View>
        <View style={styles.centre}>
          <View style={styles.cadre}>
            {permission?.granted && !absente && (
              <CameraView
                facing="back"
                barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                onBarcodeScanned={({ data }) => {
                  if (lu.current) return;
                  lu.current = true;
                  surLecture(lireQrAdresse(data));
                }}
                onMountError={() => setAbsente(true)}
                style={StyleSheet.absoluteFill}
              />
            )}
          </View>
          <View accessibilityLiveRegion="polite" style={styles.textes}>
            {probleme && (
              <Texte variante="h3" centre style={styles.clair}>
                {t(`echange.qr.${probleme}.titre`)}
              </Texte>
            )}
            <Texte variante="bodySmall" centre style={styles.attenue}>
              {t(probleme ? `echange.qr.${probleme}.texte` : 'echange.qr.consigne')}
            </Texte>
          </View>
        </View>
        {refusee && (
          <View style={styles.pied}>
            <Bouton
              libelle={t(`profil.identite.photo.${permission.canAskAgain ? 'autoriser' : 'reglages'}`)}
              onPress={() => void (permission.canAskAgain ? demander() : Linking.openSettings())}
            />
          </View>
        )}
      </View>
    </Modal>
  );
}

const useStyles = creerStyles(() => ({
  ecran: { flex: 1, backgroundColor: brand.nightDeep },
  entete: { minHeight: size.topBar, paddingHorizontal: space[3], flexDirection: 'row', alignItems: 'center' },
  titre: { flex: 1 },
  equilibre: { width: 44, height: 44 },
  clair: { color: '#FFFFFF' },
  attenue: { color: 'rgba(255,255,255,0.72)' },
  centre: { flex: 1, justifyContent: 'center', gap: space[5], padding: space[5] },
  cadre: {
    width: '100%',
    maxWidth: 300,
    aspectRatio: 1,
    alignSelf: 'center',
    overflow: 'hidden',
    borderRadius: radius.lg,
    borderWidth: 3,
    borderColor: brand.yellowKivu,
  },
  textes: { gap: space[0] },
  pied: { paddingHorizontal: space.screenPadding },
}));
