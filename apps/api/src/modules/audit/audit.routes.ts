import { Router } from 'express';
import type { Contexte } from '../../contexte';
import type { Gardes } from '../../middlewares/authentification';
import { parametresEvenement, requeteAudit } from './audit.schema';

export function creerRouteurAudit({ audit, lectureAudit }: Contexte, { permission }: Gardes): Router {
  const voir = permission('audit.voir', 'lecture');
  const routeur = Router();
  routeur.get('/', voir, async (req, res) => {
    res.json(await lectureAudit.lister(requeteAudit.parse(req.query)));
  });
  routeur.get('/verification', voir, async (_req, res) => {
    res.json(await audit.verifierChaine());
  });
  routeur.get('/:idEvenementAudit', voir, async (req, res) => {
    res.json(await lectureAudit.lire(parametresEvenement.parse(req.params).idEvenementAudit));
  });
  return routeur;
}
