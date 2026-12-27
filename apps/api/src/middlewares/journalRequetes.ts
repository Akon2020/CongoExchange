import type { RequestHandler } from 'express';
import type { Journal } from '../lib/journal';

/** Journalise chaque réponse. La chaîne de requête et les en-têtes sont exclus : ils peuvent contenir des données personnelles. */
export function journalRequetes(journal: Journal): RequestHandler {
  return (req, res, next) => {
    const debut = performance.now();
    const chemin = req.path;
    res.on('finish', () => {
      journal.info(
        {
          idRequete: req.idRequete,
          methode: req.method,
          chemin,
          statut: res.statusCode,
          dureeMs: Math.round(performance.now() - debut),
        },
        'requête traitée',
      );
    });
    next();
  };
}
