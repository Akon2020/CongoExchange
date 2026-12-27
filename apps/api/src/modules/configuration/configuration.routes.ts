import { Router } from 'express';
import type { Contexte } from '../../contexte';
import { Pays } from '../../db/models';

export function creerRouteurConfiguration({ configuration }: Contexte): Router {
  const routeur = Router();
  routeur.get('/config/public', async (_req, res) => {
    res.json({ parametres: await configuration.lirePublics() });
  });
  routeur.get('/pays', async (_req, res) => {
    const pays = await Pays.findAll({ where: { estActif: true }, order: [['ordreAffichage', 'ASC']] });
    res.json({
      donnees: pays.map(({ codeIso2, nom, indicatifTelephonique, region, inscriptionsOuvertes }) => ({
        codeIso2,
        nom,
        indicatifTelephonique,
        region,
        inscriptionsOuvertes,
      })),
    });
  });
  return routeur;
}
