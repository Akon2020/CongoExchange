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
const identifiant = `com.congoexchange.app${suffixe}`;

const NUIT_CONGO = '#0E1B3D';

const config: ExpoConfig = {
  name: nom,
  slug: 'congo-exchange',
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
  ],
  experiments: { typedRoutes: true, reactCompiler: true },
};

export default config;
