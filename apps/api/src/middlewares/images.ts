import { raw, type RequestHandler } from 'express';
import type { Contexte } from '../contexte';
import { TYPES_IMAGE } from '../lib/images';

/** Lit une image en corps de requête. La taille maximale est un paramètre, relu après l'authentification. */
export function lectureImage({ configuration }: Pick<Contexte, 'configuration'>): RequestHandler {
  return async (req, res, next) => {
    const limite = (await configuration.lire('fichiers.tailleMaxKycMo')) * 1024 * 1024;
    raw({ type: [...TYPES_IMAGE], limit: limite })(req, res, next);
  };
}
