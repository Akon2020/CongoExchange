import { Router } from 'express';
import type { Contexte } from '../../contexte';

/** Réglages lus par le site et l'application, sans connexion. */
export function creerRouteurConfiguration({ configuration, consultation }: Contexte): Router {
  const routeur = Router();
  routeur.get('/config/public', async (_req, res) => {
    const [parametres, versionsMobiles] = await Promise.all([
      configuration.lirePublics(),
      consultation.lireVersionsMobiles(),
    ]);
    res.json({ parametres, versionsMobiles });
  });
  routeur.get('/pays', async (_req, res) => {
    res.json({ donnees: await consultation.listerPaysPublics() });
  });
  routeur.get('/devises', async (_req, res) => {
    res.json({ donnees: await consultation.listerDevisesPubliques() });
  });
  routeur.get('/cryptos', async (_req, res) => {
    res.json({ donnees: await consultation.listerCryptosPubliques() });
  });
  routeur.get('/niveaux-verification', async (_req, res) => {
    res.json({ donnees: await consultation.listerNiveauxPublics() });
  });
  return routeur;
}
