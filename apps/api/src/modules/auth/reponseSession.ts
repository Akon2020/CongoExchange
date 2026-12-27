import type { Request, Response } from 'express';
import type { Contexte } from '../../contexte';
import { ErreurMetier } from '../../lib/erreurs';
import { estMobile, lireCookie, lireInfosRequete, type InfosRequete } from '../../lib/requete';
import { corpsRafraichissement } from './auth.schema';
import { COOKIES, type CookiesSession } from './cookies';
import type { JetonsSession } from './sessions.service';
import type { Titulaire } from './titulaire';

/** Sur le web, les jetons partent en cookies httpOnly et jamais dans le corps, lisible par JavaScript. */
export function presenterJetons(
  res: Response,
  cookies: CookiesSession,
  type: Titulaire['type'],
  { plateforme }: Pick<InfosRequete, 'plateforme'>,
  jetons: JetonsSession,
) {
  const { dateExpirationAcces } = jetons;
  if (type === 'client' && estMobile(plateforme)) {
    const { jetonAcces, jetonRafraichissement, dateExpirationSession } = jetons;
    return { dateExpirationAcces, jetons: { jetonAcces, jetonRafraichissement, dateExpirationSession } };
  }
  cookies.poser(res, type, jetons);
  return { dateExpirationAcces };
}

/** Rafraîchissement et déconnexion, identiques pour les clients et l'équipe. */
export function creerCycleSession(
  { sessions }: Pick<Contexte, 'sessions'>,
  cookies: CookiesSession,
  type: Titulaire['type'],
) {
  const lireJeton = (req: Request) => {
    const cookie = lireCookie(req, COOKIES[type].rafraichissement);
    if (cookie) return { jeton: cookie, parCookie: true };
    // req.body est absent si la requête n'a pas de corps.
    const { jetonRafraichissement } = corpsRafraichissement.parse(req.body);
    return { jeton: jetonRafraichissement, parCookie: false };
  };

  return {
    rafraichir: async (req: Request, res: Response) => {
      const { jeton, parCookie } = lireJeton(req);
      if (!jeton) throw new ErreurMetier(401, 'NON_AUTHENTIFIE', 'Connectez-vous pour continuer.');
      const infos = lireInfosRequete(req);
      try {
        const jetons = await sessions.rafraichir(type, jeton, infos);
        // Un jeton reçu par cookie repart par cookie, quelle que soit la plateforme annoncée.
        res.json(presenterJetons(res, cookies, type, parCookie ? { plateforme: 'web' } : infos, jetons));
      } catch (erreur) {
        if (parCookie && erreur instanceof ErreurMetier) cookies.effacer(res, type);
        throw erreur;
      }
    },
    deconnecter: async (req: Request, res: Response) => {
      const { jeton } = lireJeton(req);
      if (jeton) await sessions.fermer(jeton);
      cookies.effacer(res, type);
      res.status(204).end();
    },
  };
}
