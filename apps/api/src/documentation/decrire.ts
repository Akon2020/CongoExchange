import type { OpenAPIRegistry, ResponseConfig, RouteConfig } from '@asteasolutions/zod-to-openapi';
import type { z } from '../lib/zod';
import { reponseJson, schemaErreur } from './schemas';

const ERREURS = {
  401: 'Non authentifié, ou identifiants refusés.',
  403: 'Action non autorisée.',
  404: 'Ressource introuvable.',
  409: "Conflit avec l'état actuel.",
  410: 'Code, lien ou étape expiré.',
  422: 'Informations invalides.',
  429: 'Trop de requêtes, trop de codes ou compte bloqué.',
  503: 'Service indisponible.',
};

interface Route {
  methode: RouteConfig['method'];
  chemin: string;
  resume: string;
  description?: string;
  /** Session exigée. Absent : route publique. */
  acces?: 'client' | 'equipe';
  permission?: string;
  corps?: z.ZodType;
  parametres?: z.ZodObject;
  requete?: z.ZodObject;
  succes: { statut?: number; description: string; schema?: z.ZodType };
  erreurs?: (keyof typeof ERREURS)[];
}

/** Décrit une route sous un préfixe et une étiquette, avec ses erreurs au format commun. */
export function creerDescripteur(registre: OpenAPIRegistry, prefixe: string, etiquette: string) {
  return (route: Route): void => {
    const { acces, permission, corps, parametres, requete, succes } = route;
    const erreurs = new Set<keyof typeof ERREURS>([429, ...(route.erreurs ?? [])]);
    if (acces) erreurs.add(401);
    if (permission) erreurs.add(403);
    if (corps ?? parametres ?? requete) erreurs.add(422);
    const responses: Record<number, ResponseConfig> = {
      [succes.statut ?? 200]: succes.schema
        ? reponseJson(succes.description, succes.schema)
        : { description: succes.description },
    };
    for (const statut of erreurs) responses[statut] = reponseJson(ERREURS[statut], schemaErreur);

    const description = [route.description, permission && `Permission : \`${permission}\`.`]
      .filter(Boolean)
      .join('\n\n');
    registre.registerPath({
      method: route.methode,
      path: `${prefixe}${route.chemin}`,
      tags: [etiquette],
      summary: route.resume,
      ...(description ? { description } : {}),
      ...(acces ? { security: [{ [`jeton-${acces}`]: [] }, { [`cookie-${acces}`]: [] }] } : {}),
      request: {
        ...(corps ? { body: { required: true, content: { 'application/json': { schema: corps } } } } : {}),
        ...(parametres ? { params: parametres } : {}),
        ...(requete ? { query: requete } : {}),
      },
      responses,
    });
  };
}
