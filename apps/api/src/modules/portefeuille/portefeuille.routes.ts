import { Router } from 'express';
import type { Contexte } from '../../contexte';
import { sessionDe, type Gardes } from '../../middlewares/authentification';
import { requetePortefeuille } from './portefeuille.schema';

export function creerRouteurPortefeuille({ portefeuille }: Contexte, { client }: Gardes): Router {
  const routeur = Router();
  routeur.get('/', client, async (req, res) => {
    const { devise } = requetePortefeuille.parse(req.query);
    res.json(await portefeuille.lire(sessionDe(req).titulaire.id, devise));
  });
  return routeur;
}
