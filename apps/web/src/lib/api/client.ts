import creerClient from 'openapi-fetch';
import type { paths } from './schema';

/**
 * Client typé par le contrat de l'API, réservé au serveur Next.js.
 * Les types se régénèrent avec `npm run api:types`, API démarrée.
 */
export function clientApi() {
  const baseUrl = process.env.API_URL;
  if (!baseUrl) throw new Error("La variable d'environnement API_URL est obligatoire.");
  return creerClient<paths>({ baseUrl });
}
