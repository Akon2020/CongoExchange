import type { ExpoConfig } from 'expo/config';

// Un identifiant par environnement : les trois versions peuvent cohabiter sur un même téléphone.
const VARIANTES = {
  local: { suffixe: '.dev', nom: 'Congo Exchange (dev)' },
  preproduction: { suffixe: '.preprod', nom: 'Congo Exchange (préprod)' },
  production: { suffixe: '', nom: 'Congo Exchange' },
};

const environnement = process.env.EXPO_PUBLIC_ENVIRONNEMENT ?? 'local';
if (!(environnement in VARIANTES)) {
  throw new Error(`EXPO_PUBLIC_ENVIRONNEMENT doit valoir ${Object.keys(VARIANTES).join(', ')}.`);
}
const { suffixe, nom } = VARIANTES[environnement as keyof typeof VARIANTES];
const IDENTIFIANT = 'com.congoexchange.app';
const identifiant = `${IDENTIFIANT}${suffixe}`;

const NUIT_CONGO = '#0E1B3D';
const TEXTE_CAMERA =
  "L'appareil photo sert à photographier votre pièce d'identité et votre visage pour vérifier votre compte, et à lire le QR code d'une adresse.";
const TEXTE_PHOTOS = "Vos photos servent à choisir une image de votre pièce d'identité ou de votre paiement.";
const TEXTE_FACE_ID = "Face ID sert à déverrouiller l'application sans saisir votre mot de passe.";

const config: ExpoConfig = {
  name: nom,
  slug: 'congo-exchange',
  owner: 'akon1703',
  version: '1.0.0',
  scheme: 'congoexchange',
  orientation: 'portrait',
  userInterfaceStyle: 'automatic',
  icon: './assets/images/icon.png',
  ios: {
    bundleIdentifier: identifiant,
    supportsTablet: false,
    infoPlist: { CFBundleDevelopmentRegion: 'fr' },
  },
  android: {
    package: identifiant,
    // Adresse de la version publiée. Celle de l'App Store (`ios.appStoreUrl`) sera connue à sa création.
    playStoreUrl: `https://play.google.com/store/apps/details?id=${IDENTIFIANT}`,
    adaptiveIcon: {
      backgroundColor: NUIT_CONGO,
      foregroundImage: './assets/images/android-icon-foreground.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
  },
  // Le navigateur sert seulement à contrôler l'interface sans émulateur : rien n'y est publié.
  web: { output: 'single', favicon: './assets/images/favicon.png' },
  plugins: [
    'expo-router',
    [
      'expo-splash-screen',
      {
        image: './assets/images/logo.png',
        imageWidth: 160,
        backgroundColor: '#F4F6FA',
        dark: { image: './assets/images/logo.png', backgroundColor: '#070D1D' },
      },
    ],
    // Les deux modules écrivent le même texte : `false` pour l'un effacerait celui de l'autre.
    ['expo-secure-store', { faceIDPermission: TEXTE_FACE_ID }],
    ['expo-local-authentication', { faceIDPermission: TEXTE_FACE_ID }],
    // Seules des photos sont prises : ni micro, ni lecture de codes.
    [
      'expo-camera',
      {
        cameraPermission: TEXTE_CAMERA,
        microphonePermission: false,
        recordAudioAndroid: false,
        barcodeScannerEnabled: true,
      },
    ],
    [
      'expo-image-picker',
      { photosPermission: TEXTE_PHOTOS, cameraPermission: TEXTE_CAMERA, microphonePermission: false },
    ],
  ],
  experiments: { typedRoutes: true, reactCompiler: true },
  extra: { eas: { projectId: '3e8eda49-7aa8-4794-a303-53f3613c4651' } },
};

export default config;
