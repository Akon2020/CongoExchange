import type { RequestHandler } from 'express';
import { lireCookie } from '../lib/requete';
import { ErreurMetier } from '../lib/erreurs';
import { COOKIES } from '../modules/auth/cookies';

const METHODES_SURES = new Set(['GET', 'HEAD', 'OPTIONS']);
const NOMS = Object.values(COOKIES).flatMap(({ acces, rafraichissement }) => [acces, rafraichissement]);

/**
 * Une requête authentifiée par cookie qui modifie des données doit porter l'en-tête X-Platform :
 * un autre site ne peut pas l'ajouter sans l'accord de CORS. L'origine, si elle est connue, est vérifiée.
 */
export function protectionCsrf(originesAutorisees: string[]): RequestHandler {
  return (req, _res, next) => {
    const parCookie = NOMS.some((nom) => lireCookie(req, nom)) && !req.get('Authorization');
    if (METHODES_SURES.has(req.method) || !parCookie) {
      next();
      return;
    }
    const origine = req.get('Origin');
    if (!req.get('X-Platform') || (origine !== undefined && !originesAutorisees.includes(origine))) {
      throw new ErreurMetier(403, 'REQUETE_NON_AUTORISEE', "L'origine de la requête n'est pas autorisée.");
    }
    next();
  };
}
