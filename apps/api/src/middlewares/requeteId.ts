import { randomBytes } from 'node:crypto';
import type { RequestHandler } from 'express';

// 40 caractères au plus : taille de la colonne evenementsAudit.idRequete.
const FORMAT_ACCEPTE = /^[\w-]{8,40}$/;

declare module 'express-serve-static-core' {
  interface Request {
    idRequete: string;
  }
}

/** Reprend l'en-tête X-Request-Id s'il est valide, sinon en crée un, et le renvoie dans la réponse. */
export const requeteId: RequestHandler = (req, res, next) => {
  const recu = req.get('X-Request-Id');
  req.idRequete = recu && FORMAT_ACCEPTE.test(recu) ? recu : `req_${randomBytes(8).toString('hex')}`;
  res.set('X-Request-Id', req.idRequete);
  next();
};
