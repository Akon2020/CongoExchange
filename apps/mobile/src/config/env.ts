const ENVIRONNEMENTS = ['local', 'preproduction', 'production'] as const;
type Environnement = (typeof ENVIRONNEMENTS)[number];

interface Env {
  environnement: Environnement;
  urlApi: string;
}

export function validerEnv(environnement = 'local', urlApi = ''): Env {
  const nom = ENVIRONNEMENTS.find((e) => e === environnement);
  if (!nom) {
    throw new Error(`EXPO_PUBLIC_ENVIRONNEMENT doit valoir ${ENVIRONNEMENTS.join(', ')}.`);
  }
  if (!urlApi) throw new Error('EXPO_PUBLIC_API_URL est obligatoire.');
  if (nom !== 'local' && !urlApi.startsWith('https://')) {
    throw new Error('EXPO_PUBLIC_API_URL doit utiliser HTTPS hors du développement local.');
  }
  return { environnement: nom, urlApi };
}

// Expo remplace ces deux expressions au moment du build : elles doivent rester écrites en entier.
export const lireEnv = () =>
  validerEnv(process.env.EXPO_PUBLIC_ENVIRONNEMENT, process.env.EXPO_PUBLIC_API_URL);
