import creerClient from 'openapi-fetch';
import { env } from '@/config/env';
import { ESPACES, type Espace } from '@/config/espaces';
import { finSession } from '@/lib/session';
import { creerErreur, ErreurApi } from './erreurs';
import type { paths } from './schema';

/**
 * Client du navigateur. Les jetons sont dans des cookies `httpOnly` : ce code ne les voit jamais.
 * L'en-tête X-Platform est exigé par l'API pour toute requête qui modifie des données.
 */
const enTetes = (espace: Espace) => ({ 'X-Platform': ESPACES[espace].plateforme });

const renouvellements = new Map<Espace, Promise<boolean>>();
const derniersRenouvellements = new Map<Espace, number>();

async function demanderRenouvellement(espace: Espace): Promise<boolean> {
  const reponse = await fetch(`${env.urlApi}${ESPACES[espace].racineAuth}/rafraichissement`, {
    method: 'POST',
    credentials: 'include',
    headers: enTetes(espace),
  });
  if (reponse.ok) {
    derniersRenouvellements.set(espace, Date.now());
    return true;
  }
  if (reponse.status !== 401 && reponse.status !== 403) {
    throw creerErreur(await reponse.json().catch(() => null), reponse);
  }
  finSession.signaler(espace, 'expiree');
  return false;
}

/**
 * Renouvelle la session. L'API compte ce renouvellement comme une activité : ne jamais l'appeler
 * sans action de la personne. Les demandes simultanées n'en font qu'une.
 */
export function renouvelerSession(espace: Espace): Promise<boolean> {
  const enCours = renouvellements.get(espace);
  if (enCours) return enCours;
  const demande = demanderRenouvellement(espace).finally(() => renouvellements.delete(espace));
  renouvellements.set(espace, demande);
  return demande;
}

export const dernierRenouvellement = (espace: Espace) => derniersRenouvellements.get(espace) ?? 0;

/** Le jeton d'accès dure quelques minutes : au premier refus, il est renouvelé et la requête repart. */
async function envoyer(espace: Espace, requete: Request): Promise<Response> {
  const copie = requete.clone();
  const reponse = await fetch(requete);
  const estAuthentification = new URL(requete.url).pathname.startsWith(`${ESPACES[espace].racineAuth}/`);
  if (reponse.status !== 401 || estAuthentification) return reponse;
  return (await renouvelerSession(espace)) ? fetch(copie) : reponse;
}

const creer = (espace: Espace) =>
  creerClient<paths>({
    baseUrl: env.urlApi,
    credentials: 'include',
    headers: enTetes(espace),
    fetch: (requete) => envoyer(espace, requete),
  });

export const api = { client: creer('client'), equipe: creer('equipe') };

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

/** Ferme la session côté API et efface les cookies. */
export function fermerSession(espace: Espace): Promise<unknown> {
  return lire(
    espace === 'client'
      ? api.client.POST('/v1/auth/deconnexion', { body: {} })
      : api.equipe.POST('/v1/equipe/auth/deconnexion', { body: {} }),
  );
}
