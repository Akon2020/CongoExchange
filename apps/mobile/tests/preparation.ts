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
