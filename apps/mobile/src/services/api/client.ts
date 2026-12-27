import Constants from 'expo-constants';
import creerClient from 'openapi-fetch';
import { Platform } from 'react-native';
import { lireEnv } from '@/config/env';
import type { paths } from './schema';

/** Client typé par le contrat de l'API. Les types se régénèrent avec `npm run api:types`. */
export function creerClientApi() {
  return creerClient<paths>({
    baseUrl: lireEnv().urlApi,
    // La session mobile utilise un jeton Bearer, jamais de cookie.
    credentials: 'omit',
    headers: {
      'X-App-Version': Constants.expoConfig?.version,
      'X-Platform': Platform.OS,
    },
  });
}
