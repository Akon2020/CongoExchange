module.exports = {
  preset: 'jest-expo',
  testMatch: ['<rootDir>/tests/**/*.test.{ts,tsx}'],
  // Le premier parcours d'un fichier charge toute l'application : 5 s ne suffisent pas sur un poste chargé.
  testTimeout: 30_000,
  setupFiles: ['<rootDir>/tests/preparation.ts'],
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|@gorhom/.*|phosphor-react-native|openapi-fetch|standard-navigation)',
  ],
};
