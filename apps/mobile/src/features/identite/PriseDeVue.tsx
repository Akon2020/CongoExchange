import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Linking from 'expo-linking';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, AppState, Image, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton } from '@/components/ui/Bouton';
import { Pression } from '@/components/ui/Pression';
import { Texte } from '@/components/ui/Texte';
import { ImageIcon, LightningIcon, XIcon, type Icone } from '@/components/ui/icones';
import { effacerFichier } from '@/services/fichiers';
import { brand, creerStyles, radius, size, space } from '@/theme';
import { CadrePhoto } from './CadrePhoto';
import { choisirPhoto, preparerPhoto } from './photos';
import type { Face, Piece } from './textes';

interface Photo {
  adresse: string;
  /** Une photo prise ici se montre comme elle a été cadrée, une photo de la galerie en entier. */
  cadree: boolean;
}

interface PropsPrise {
  piece: Piece;
  face: Face;
  envoi: { enCours: boolean; erreur?: string };
  surPhoto: (adresse: string) => void;
  /** Une nouvelle photo remplace celle qui a été proposée. */
  surReprise: () => void;
  surFermeture: () => void;
}

/** Prise d'une photo dans son cadre, puis relecture avant l'envoi. Sombre dans les deux thèmes. */
export function PriseDeVue({ piece, face, envoi, surPhoto, surReprise, surFermeture }: PropsPrise) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { top, bottom } = useSafeAreaInsets();
  const camera = useRef<CameraView>(null);
  const [permission, demander, relire] = useCameraPermissions();
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [etat, setEtat] = useState<'attente' | 'prete' | 'occupee' | 'absente'>('attente');
  const [echec, setEchec] = useState(false);
  const [lampe, setLampe] = useState(false);
  const estSelfie = face === 'selfie';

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

  // Reprise ou abandonnée, une photo d'identité ne reste pas sur le téléphone.
  useEffect(() => (photo ? () => effacerFichier(photo.adresse) : undefined), [photo]);

  const garder = async (cadree: boolean, obtenir: () => Promise<string | null | undefined>) => {
    setEchec(false);
    setEtat('occupee');
    try {
      const originale = await obtenir();
      if (originale) setPhoto({ adresse: await preparerPhoto(originale), cadree });
    } catch {
      setEchec(true);
    }
    setEtat('prete');
  };
  const prendre = () => garder(true, async () => (await camera.current?.takePictureAsync({ quality: 1 }))?.uri);
  const reprendre = () => {
    setPhoto(null);
    setEtat('attente');
    surReprise();
  };

  const refusee = permission?.status === 'denied';
  const sujet = estSelfie ? 'selfie' : piece === 'passeport' ? 'passeport' : `${piece}.${face}` as const;
  const consigne = photo ? 'relecture' : refusee ? 'refusee' : etat === 'absente' ? 'absente' : null;

  return (
    <View style={[styles.ecran, { paddingTop: top, paddingBottom: Math.max(bottom, space[4]) }]}>
      <StatusBar style="light" />
      <View style={styles.entete}>
        <BoutonSombre
          libelle={t('commun.fermer')}
          icone={XIcon}
          disabled={envoi.enCours}
          onPress={surFermeture}
        />
        <Texte variante="h3" centre accessibilityRole="header" style={[styles.clair, styles.titre]}>
          {t(estSelfie ? 'profil.identite.photo.titreSelfie' : 'profil.identite.photo.titrePiece')}
        </Texte>
        {estSelfie || photo ? (
          <View style={styles.equilibre} />
        ) : (
          <BoutonSombre
            libelle={t('profil.identite.photo.lampe')}
            icone={LightningIcon}
            actif={lampe}
            onPress={() => setLampe(!lampe)}
          />
        )}
      </View>
      <ScrollView contentContainerStyle={styles.centre}>
        <CadrePhoto forme={estSelfie ? 'visage' : 'document'}>
          {photo ? (
            <Image
              accessible
              accessibilityLabel={t('profil.identite.photo.apercu')}
              source={{ uri: photo.adresse }}
              resizeMode={photo.cadree ? 'cover' : 'contain'}
              style={StyleSheet.absoluteFill}
            />
          ) : (
            permission?.granted &&
            etat !== 'absente' && (
              <CameraView
                ref={camera}
                facing={estSelfie ? 'front' : 'back'}
                enableTorch={lampe && !estSelfie}
                onCameraReady={() => setEtat('prete')}
                onMountError={() => setEtat('absente')}
                style={StyleSheet.absoluteFill}
              />
            )
          )}
        </CadrePhoto>
        <View accessibilityLiveRegion="polite" style={styles.textes}>
          <Texte variante="h3" centre style={styles.clair}>
            {t(consigne ? `profil.identite.photo.${consigne}.titre` : `profil.identite.photo.sujets.${sujet}`)}
          </Texte>
          <Texte variante="bodySmall" centre style={styles.attenue}>
            {t(
              consigne
                ? `profil.identite.photo.${consigne}.texte`
                : estSelfie
                  ? 'profil.identite.photo.consigneSelfie'
                  : 'profil.identite.photo.consignePiece',
            )}
          </Texte>
        </View>
        {(echec || envoi.erreur) && (
          <Bandeau ton="erreur" texte={envoi.erreur ?? t('profil.identite.photo.echec')} />
        )}
      </ScrollView>
      {photo ? (
        <View style={styles.relecture}>
          <Bouton
            libelle={t('profil.identite.photo.utiliser')}
            chargement={envoi.enCours}
            onPress={() => surPhoto(photo.adresse)}
          />
          <Pression
            accessibilityLabel={t('profil.identite.photo.reprendre')}
            disabled={envoi.enCours}
            onPress={reprendre}
            style={styles.reprendre}
          >
            <Texte variante="button" style={styles.clair}>
              {t('profil.identite.photo.reprendre')}
            </Texte>
          </Pression>
        </View>
      ) : (
        <>
          {refusee && (
            <View style={styles.relecture}>
              <Bouton
                libelle={t(`profil.identite.photo.${permission.canAskAgain ? 'autoriser' : 'reglages'}`)}
                onPress={() => void (permission.canAskAgain ? demander() : Linking.openSettings())}
              />
            </View>
          )}
          <View style={styles.commandes}>
            <View style={styles.cote}>
              {!estSelfie && (
                <BoutonSombre
                  libelle={t('profil.identite.photo.galerie')}
                  icone={ImageIcon}
                  carre
                  disabled={etat === 'occupee'}
                  onPress={() => void garder(false, choisirPhoto)}
                />
              )}
            </View>
            {permission?.granted && etat !== 'absente' && (
              <Pression
                accessibilityLabel={t('profil.identite.photo.prendre')}
                accessibilityState={{ disabled: etat !== 'prete', busy: etat === 'occupee' }}
                disabled={etat !== 'prete'}
                onPress={() => void prendre()}
                style={[styles.declencheur, etat === 'attente' && styles.inactif]}
              >
                <View style={styles.disque}>
                  {etat === 'occupee' && <ActivityIndicator color={brand.nightCongo} />}
                </View>
              </Pression>
            )}
            <View style={styles.cote} />
          </View>
        </>
      )}
    </View>
  );
}

interface PropsBoutonSombre {
  libelle: string;
  icone: Icone;
  onPress: () => void;
  actif?: boolean;
  carre?: boolean;
  disabled?: boolean;
}

function BoutonSombre({ libelle, icone: IconeBouton, onPress, actif, carre, disabled }: PropsBoutonSombre) {
  const styles = useStyles();
  return (
    <Pression
      accessibilityLabel={libelle}
      accessibilityRole={actif === undefined ? 'button' : 'switch'}
      accessibilityState={{ checked: actif, disabled: Boolean(disabled) }}
      disabled={disabled}
      hitSlop={(size.touchMin - 44) / 2}
      onPress={onPress}
      style={[styles.bouton, carre && styles.carre, actif && styles.boutonActif]}
    >
      <IconeBouton size={20} color={actif ? brand.nightCongo : '#FFFFFF'} weight={actif ? 'fill' : 'bold'} />
    </Pression>
  );
}

const useStyles = creerStyles(() => ({
  ecran: { flex: 1, backgroundColor: brand.nightDeep },
  entete: { minHeight: size.topBar, paddingHorizontal: space[3], flexDirection: 'row', alignItems: 'center' },
  titre: { flex: 1 },
  equilibre: { width: 44, height: 44 },
  clair: { color: '#FFFFFF' },
  attenue: { color: 'rgba(255,255,255,0.72)' },
  centre: { flexGrow: 1, justifyContent: 'center', gap: space[5], padding: space[5] },
  textes: { gap: space[0] },
  relecture: { paddingHorizontal: space.screenPadding, gap: space[1] },
  reprendre: { minHeight: size.button, alignItems: 'center', justifyContent: 'center' },
  commandes: { minHeight: 74, paddingHorizontal: space[7], flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cote: { width: 44 },
  bouton: {
    width: 44,
    height: 44,
    borderRadius: radius.full,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  carre: { borderRadius: radius.md },
  boutonActif: { backgroundColor: brand.yellowKivu },
  declencheur: {
    width: 74,
    height: 74,
    padding: 5,
    borderRadius: radius.full,
    borderWidth: 4,
    borderColor: '#FFFFFF',
  },
  inactif: { opacity: 0.5 },
  disque: {
    flex: 1,
    borderRadius: radius.full,
    backgroundColor: brand.yellowKivu,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
