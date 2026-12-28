import { Router } from 'express';
import type { Contexte } from '../../contexte';
import { sessionDe, type Gardes } from '../../middlewares/authentification';
import { parametresMarche, requeteHistorique } from './cours.schema';

/** Cours des cryptos, lisibles sans connexion. */
export function creerRouteurMarches({ marches }: Contexte): Router {
  const routeur = Router();
  routeur.get('/', async (_req, res) => {
    res.json({ donnees: await marches.lister() });
  });
  routeur.get('/:symbole', async (req, res) => {
    res.json(await marches.lire(parametresMarche.parse(req.params).symbole));
  });
  routeur.get('/:symbole/historique', async (req, res) => {
    const { symbole } = parametresMarche.parse(req.params);
    const { periode } = requeteHistorique.parse(req.query);
    res.json({ donnees: await marches.lireHistorique(symbole, periode) });
  });
  return routeur;
}

export function creerRouteurFavoris({ marches }: Contexte, { client }: Gardes): Router {
  const routeur = Router();
  routeur.get('/', client, async (req, res) => {
    res.json({ donnees: await marches.listerFavoris(sessionDe(req).titulaire.id) });
  });
  routeur.put('/:symbole', client, async (req, res) => {
    await marches.ajouterFavori(sessionDe(req).titulaire.id, parametresMarche.parse(req.params).symbole);
    res.status(204).end();
  });
  routeur.delete('/:symbole', client, async (req, res) => {
    await marches.retirerFavori(sessionDe(req).titulaire.id, parametresMarche.parse(req.params).symbole);
    res.status(204).end();
  });
  return routeur;
}
