import Constants from 'expo-constants';
import * as Device from 'expo-device';
import creerClient from 'openapi-fetch';
import { Platform } from 'react-native';
import { lireEnv } from '@/config/env';
import {
  fermerSession,
  lireAppareil,
  lireJetonAcces,
  lireJetonRafraichissement,
  remplacerJetons,
} from '../session';
import { creerErreur, ErreurApi } from './erreurs';
import type { components, paths } from './schema';

/** Sans limite, une requête peut rester en attente indéfiniment sur un réseau instable. */
const DELAI_REPONSE_MS = 30_000;
const RACINE_AUTH = '/v1/auth/';

/** Marque et modèle seulement : le nom donné au téléphone peut contenir celui de la personne. */
export function nommerAppareil(marque: string | null, modele: string | null): string {
  const complet = modele?.toLowerCase().startsWith(marque?.toLowerCase() ?? '') ? modele : `${marque ?? ''} ${modele ?? ''}`;
  // Un en-tête HTTP n'accepte que des caractères simples.
  const nom = complet.replace(/[^\x20-\x7E]/g, '').trim();
  return nom.slice(0, 120) || (Platform.OS === 'ios' ? 'iPhone' : 'Android');
}

function enTetes(): Record<string, string> {
  const appareil = lireAppareil();
  return {
    'X-App-Version': Constants.expoConfig?.version ?? '0.0.0',
    // Le navigateur, qui sert à contrôler l'interface, se présente comme l'application Android.
    'X-Platform': Platform.OS === 'ios' ? 'ios' : 'android',
    'X-Device-Name': nommerAppareil(Device.brand, Device.modelName),
    ...(appareil ? { 'X-Device-Id': appareil } : {}),
  };
}

async function appeler(url: string, options: RequestInit): Promise<Response> {
  const annulation = new AbortController();
  const minuterie = setTimeout(() => annulation.abort(), DELAI_REPONSE_MS);
  try {
    // La session mobile utilise un jeton Bearer, jamais de cookie.
    return await fetch(url, { ...options, credentials: 'omit', signal: annulation.signal });
  } finally {
    clearTimeout(minuterie);
  }
}

async function demanderRenouvellement(): Promise<boolean> {
  const ancien = lireJetonRafraichissement();
  if (!ancien) return false;
  const reponse = await appeler(`${lireEnv().urlApi}${RACINE_AUTH}rafraichissement`, {
    method: 'POST',
    headers: { ...enTetes(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ jetonRafraichissement: ancien }),
  });
  if (reponse.ok) {
    const { jetons } = (await reponse.json()) as components['schemas']['SessionRafraichie'];
    if (!jetons) throw new ErreurApi('REPONSE_INVALIDE', reponse.status);
    await remplacerJetons(ancien, jetons);
    return true;
  }
  if (reponse.status !== 401 && reponse.status !== 403) {
    throw creerErreur(await reponse.json().catch(() => null), reponse);
  }
  if (lireJetonRafraichissement() === ancien) await fermerSession('expiree');
  return false;
}

let renouvellement: Promise<boolean> | null = null;

/** Le jeton de rafraîchissement change à chaque usage : les demandes simultanées n'en font qu'une. */
function renouvelerSession(): Promise<boolean> {
  renouvellement ??= demanderRenouvellement().finally(() => {
    renouvellement = null;
  });
  return renouvellement;
}

/** Le jeton d'accès dure quelques minutes : au premier refus, il est renouvelé et la requête repart. */
async function envoyer(requete: Request): Promise<Response> {
  const { url, method } = requete;
  const corps = await requete.text();
  const estAuthentification = url.startsWith(`${lireEnv().urlApi}${RACINE_AUTH}`);

  const tenter = () => {
    const acces = lireJetonAcces();
    const headers = {
      ...enTetes(),
      ...(corps ? { 'Content-Type': 'application/json' } : {}),
      ...(acces && !estAuthentification ? { Authorization: `Bearer ${acces}` } : {}),
    };
    return appeler(url, { method, headers, ...(corps ? { body: corps } : {}) });
  };

  if (estAuthentification) return tenter();
  if (!lireJetonAcces() && lireJetonRafraichissement()) await renouvelerSession();
  const reponse = await tenter();
  if (reponse.status !== 401) return reponse;
  return (await renouvelerSession()) ? tenter() : reponse;
}

/** Client typé par le contrat de l'API. Les types se régénèrent avec `npm run api:types`. */
export const api = creerClient<paths>({ baseUrl: lireEnv().urlApi, fetch: envoyer });

/** Renvoie les données ou lève une `ErreurApi`. */
export async function lire<T>(
  appel: Promise<{ data?: T; error?: unknown; response: Response }>,
): Promise<T> {
  let resultat: Awaited<typeof appel>;
  try {
    resultat = await appel;
  } catch (erreur) {
    throw erreur instanceof ErreurApi ? erreur : new ErreurApi('RESEAU', 0);
  }
  const { data, error, response } = resultat;
  if (!response.ok) throw creerErreur(error, response);
  return data as T;
}
