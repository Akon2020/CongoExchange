process.env.EXPO_PUBLIC_API_URL = 'http://api.test';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('@react-native-community/netinfo', () =>
  jest.requireActual('@react-native-community/netinfo/jest/netinfo-mock'),
);

jest.mock('expo-haptics', () => ({ selectionAsync: jest.fn(() => Promise.resolve()) }));

// La feuille native ne s'affiche pas sous Jest. Ce remplaçant garde son contrat :
// contenu visible après `present`, retiré après `dismiss`, fermeture signalée.
jest.mock('@gorhom/bottom-sheet', () => jest.requireActual('./feuilleSimulee'));

// Reanimated 4.7 installe ici un écouteur d'animations natif, absent sous Jest, et lève une erreur.
jest.mock('react-native-reanimated/src/initializers', () => ({
  initializeReanimatedModule: () => undefined,
}));

// Stockage sécurisé en mémoire, vidé avant chaque fichier de test avec les modules.
jest.mock('expo-secure-store', () => {
  const valeurs = new Map<string, string>();
  return {
    WHEN_UNLOCKED_THIS_DEVICE_ONLY: 6,
    getItemAsync: jest.fn((cle: string) => Promise.resolve(valeurs.get(cle) ?? null)),
    setItemAsync: jest.fn((cle: string, valeur: string) => Promise.resolve(void valeurs.set(cle, valeur))),
    deleteItemAsync: jest.fn((cle: string) => Promise.resolve(void valeurs.delete(cle))),
  };
});

jest.mock('expo-local-authentication', () => ({
  SecurityLevel: { NONE: 0, SECRET: 1, BIOMETRIC_WEAK: 2, BIOMETRIC_STRONG: 3 },
  hasHardwareAsync: jest.fn(() => Promise.resolve(true)),
  getEnrolledLevelAsync: jest.fn(() => Promise.resolve(3)),
  authenticateAsync: jest.fn(() => Promise.resolve({ success: true })),
}));

jest.mock('expo-device', () => ({ brand: null, modelName: null }));

jest.mock('expo-clipboard', () => ({
  setStringAsync: jest.fn(() => Promise.resolve(true)),
  getStringAsync: jest.fn(() => Promise.resolve('')),
}));

// Jest n'évalue pas app.config.ts : la version et la fiche du store sont fournies ici.
jest.mock('expo-constants', () => ({
  ...jest.requireActual<object>('expo-constants'),
  __esModule: true,
  default: { expoConfig: { version: '1.0.0', ios: { appStoreUrl: 'https://store.test/app' } } },
}));

// Caméra, galerie et retouche natives : chaque photo devient un fichier fictif, gardé en mémoire.
jest.mock('expo-camera', () => jest.requireActual('./cameraSimulee'));

jest.mock('expo-image-picker', () => ({ launchImageLibraryAsync: jest.fn() }));

jest.mock('expo-image-manipulator', () => {
  const rendre = (uri: string, width: number, height: number) => ({
    uri,
    width,
    height,
    saveAsync: () => Promise.resolve({ uri: `${uri}-${width}`, width, height }),
  });
  const manipulate = (source: string | { uri: string }) => {
    const uri = typeof source === 'string' ? source : source.uri;
    return {
      renderAsync: () => Promise.resolve(rendre(uri, 4000, 3000)),
      resize: ({ width }: { width: number }) => ({
        renderAsync: () => Promise.resolve(rendre(uri, width, (width * 3) / 4)),
      }),
    };
  };
  return { SaveFormat: { JPEG: 'jpeg' }, ImageManipulator: { manipulate } };
});

jest.mock('@/services/fichiers', () => ({
  lireFichier: jest.fn((adresse: string) => Promise.resolve(new Uint8Array(Buffer.from(adresse)))),
  effacerFichier: jest.fn(),
}));
