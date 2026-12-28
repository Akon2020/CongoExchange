import { Router } from 'express';
import type { Contexte } from '../../contexte';
import { sessionDe, type Gardes } from '../../middlewares/authentification';
import { parametresOperation, requeteOperations } from './operations.schema';

export function creerRouteurOperations({ lectureOperations }: Contexte, { client }: Gardes): Router {
  const routeur = Router();
  routeur.get('/', client, async (req, res) => {
    res.json(await lectureOperations.lister(sessionDe(req).titulaire.id, requeteOperations.parse(req.query)));
  });
  routeur.get('/:reference', client, async (req, res) => {
    const { reference } = parametresOperation.parse(req.params);
    res.json(await lectureOperations.lire(sessionDe(req).titulaire.id, reference));
  });
  return routeur;
}
