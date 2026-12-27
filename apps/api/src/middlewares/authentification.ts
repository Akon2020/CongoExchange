import type { Request, RequestHandler } from 'express';
import type { Contexte } from '../contexte';
import { lireCookie } from '../lib/requete';
import { ErreurMetier } from '../lib/erreurs';
import { COOKIES } from '../modules/auth/cookies';
import type { SessionActive } from '../modules/auth/sessions.service';
import type { Autorisations, Niveau } from '../modules/equipe/permissions.service';

declare module 'express-serve-static-core' {
  interface Request {
    session?: SessionActive;
    autorisations?: Autorisations;
  }
}

/** Session posée par un garde. Son absence est une erreur de déclaration de la route. */
export function sessionDe(req: Request): SessionActive {
  if (!req.session) throw new Error(`Route sans garde d'authentification : ${req.method} ${req.path}`);
  return req.session;
}

/** Rôle et permissions du membre, posés par le garde `permission`. */
export function autorisationsDe(req: Request): Autorisations {
  if (!req.autorisations) throw new Error(`Route sans garde de permission : ${req.method} ${req.path}`);
  return req.autorisations;
}

function lireJeton(req: Request, type: 'client' | 'equipe'): string {
  const jeton = /^Bearer (\S+)$/.exec(req.get('Authorization') ?? '')?.[1] ?? lireCookie(req, COOKIES[type].acces);
  if (!jeton) throw new ErreurMetier(401, 'NON_AUTHENTIFIE', 'Connectez-vous pour continuer.');
  return jeton;
}

export type Gardes = ReturnType<typeof creerGardes>;

export function creerGardes({ sessions, permissions }: Pick<Contexte, 'sessions' | 'permissions'>) {
  const client: RequestHandler = async (req, _res, next) => {
    req.session = await sessions.authentifier('client', lireJeton(req, 'client'));
    next();
  };
  const identifierMembre = async (req: Request): Promise<Autorisations> => {
    req.session = await sessions.authentifier('equipe', lireJeton(req, 'equipe'));
    return permissions.lire(req.session.titulaire.id);
  };
  const equipe: RequestHandler = async (req, _res, next) => {
    await identifierMembre(req);
    next();
  };
  /** Session d'un membre dont le rôle accorde la permission. « lecture » suffit pour consulter. */
  const permission = (code: string, niveau: Niveau): RequestHandler => {
    return async (req, _res, next) => {
      req.autorisations = await identifierMembre(req);
      permissions.verifier(req.autorisations, code, niveau);
      next();
    };
  };
  return { client, equipe, permission };
}
