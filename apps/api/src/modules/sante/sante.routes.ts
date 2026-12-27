import { Router } from 'express';
import { ErreurMetier } from '../../lib/erreurs';

export function creerRouteurSante(verifierBase: () => Promise<void>): Router {
  const routeur = Router();

  routeur.get('/live', (_req, res) => {
    res.json({ statut: 'enVie' });
  });

  routeur.get('/ready', async (_req, res) => {
    try {
      await verifierBase();
    } catch (cause) {
      throw new ErreurMetier(503, 'SERVICE_INDISPONIBLE', 'Le service est momentanément indisponible.', {
        cause,
      });
    }
    res.json({ statut: 'pret', baseDeDonnees: 'disponible' });
  });

  return routeur;
}
