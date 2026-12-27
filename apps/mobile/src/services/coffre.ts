import * as SecureStore from 'expo-secure-store';

/** Lisible seulement quand l'appareil est déverrouillé, et jamais copié vers un autre appareil. */
const OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
};

export type CleCoffre = 'session' | 'activite' | 'appareil' | 'biometrie' | 'email';

/** Stockage chiffré par le système (Keychain sur iOS, Keystore sur Android). */
export const coffre = {
  lire: (cle: CleCoffre) => SecureStore.getItemAsync(cle, OPTIONS),
  ecrire: (cle: CleCoffre, valeur: string) => SecureStore.setItemAsync(cle, valeur, OPTIONS),
  effacer: (cle: CleCoffre) => SecureStore.deleteItemAsync(cle, OPTIONS),
};
