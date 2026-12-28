import Constants from 'expo-constants';
import * as Linking from 'expo-linking';
import { Platform } from 'react-native';

const { expoConfig } = Constants;

export const VERSION = expoConfig?.version ?? '0.0.0';

/** Le navigateur, qui sert à contrôler l'interface, se présente comme l'application Android. */
export const PLATEFORME = Platform.OS === 'ios' ? 'ios' : 'android';

/** Absente tant que l'application n'a pas d'adresse sur le store. */
const FICHE_STORE = PLATEFORME === 'ios' ? expoConfig?.ios?.appStoreUrl : expoConfig?.android?.playStoreUrl;

export const ouvrirStore = FICHE_STORE
  ? () => void Linking.openURL(FICHE_STORE).catch(() => undefined)
  : undefined;
