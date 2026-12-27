import { rateLimit } from 'express-rate-limit';
import { ErreurMetier } from '../lib/erreurs';

/** Limite par adresse IP. Le compteur est propre à chaque processus de l'API. */
export function limitation(requetesParMinute: number) {
  return rateLimit({
    windowMs: 60_000,
    limit: requetesParMinute,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, _res, next) => {
      next(new ErreurMetier(429, 'TROP_DE_REQUETES', 'Trop de requêtes. Réessayez dans une minute.'));
    },
  });
}
