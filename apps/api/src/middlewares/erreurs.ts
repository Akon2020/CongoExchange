import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';
import { ErreurMetier } from '../lib/erreurs';
import type { Journal } from '../lib/journal';

export const routeIntrouvable: RequestHandler = (_req, _res, next) => {
  next(new ErreurMetier(404, 'RESSOURCE_INTROUVABLE', 'La ressource demandée est introuvable.'));
};

function detailsParChamp(erreur: ZodError): Record<string, string[]> {
  const champs: Record<string, string[]> = {};
  for (const probleme of erreur.issues) {
    (champs[probleme.path.join('.') || 'requete'] ??= []).push(probleme.message);
  }
  return champs;
}

/** Les erreurs de lecture du corps (JSON illisible, corps trop lourd) portent un statut 4xx et `expose`. */
function statutErreurHttp(erreur: unknown): number | undefined {
  if (!(erreur instanceof Error) || !('expose' in erreur) || !('status' in erreur)) return undefined;
  const { expose, status } = erreur;
  return expose === true && typeof status === 'number' && status < 500 ? status : undefined;
}

export function traduireErreur(erreur: unknown): ErreurMetier {
  if (erreur instanceof ErreurMetier) return erreur;

  if (erreur instanceof ZodError) {
    return new ErreurMetier(422, 'VALIDATION_ECHOUEE', 'Certaines informations sont invalides.', {
      details: { champs: detailsParChamp(erreur) },
    });
  }

  const statut = statutErreurHttp(erreur);
  if (statut === 413) {
    return new ErreurMetier(413, 'REQUETE_TROP_VOLUMINEUSE', 'La requête est trop volumineuse.');
  }
  if (statut !== undefined) {
    return new ErreurMetier(statut, 'REQUETE_INVALIDE', 'La requête est invalide.');
  }

  return new ErreurMetier(500, 'ERREUR_INTERNE', 'Une erreur interne est survenue. Réessayez plus tard.', {
    cause: erreur,
  });
}

export function gestionnaireErreurs(journal: Journal): ErrorRequestHandler {
  return (erreur: unknown, req, res, next) => {
    if (res.headersSent) {
      next(erreur);
      return;
    }
    const { statut, code, message, details, cause } = traduireErreur(erreur);
    if (statut >= 500) {
      journal.error({ idRequete: req.idRequete, codeErreur: code, err: cause }, message);
    }
    res.status(statut).json({ erreur: { code, message, details, idRequete: req.idRequete } });
  };
}
