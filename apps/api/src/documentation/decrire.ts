import type { OpenAPIRegistry, ResponseConfig, RouteConfig } from '@asteasolutions/zod-to-openapi';
import { TYPES_IMAGE } from '../lib/images';
import { z } from '../lib/zod';
import { reponseJson, schemaErreur } from './schemas';

const ERREURS = {
  401: 'Non authentifié, ou identifiants refusés.',
  403: 'Action non autorisée.',
  404: 'Ressource introuvable.',
  409: "Conflit avec l'état actuel.",
  410: 'Code, lien ou étape expiré.',
  413: 'Contenu trop volumineux.',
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
  /** Le corps ou la réponse est une image, et non du JSON. */
  image?: 'corps' | 'reponse';
  /** Même principe, pour un fichier CSV. */
  csv?: 'corps' | 'reponse';
  parametres?: z.ZodObject;
  entetes?: z.ZodObject;
  requete?: z.ZodObject;
  succes: { statut?: number; description: string; schema?: z.ZodType };
  erreurs?: (keyof typeof ERREURS)[];
}

const contenuImage = Object.fromEntries(
  TYPES_IMAGE.map((type) => [type, { schema: z.string().openapi({ format: 'binary' }) }]),
);

const contenuCsv = { 'text/csv': { schema: z.string() } };

/** Décrit une route sous un préfixe et une étiquette, avec ses erreurs au format commun. */
export function creerDescripteur(registre: OpenAPIRegistry, prefixe: string, etiquette: string) {
  return (route: Route): void => {
    const { acces, permission, corps, image, csv, parametres, entetes, requete, succes } = route;
    const erreurs = new Set<keyof typeof ERREURS>([429, ...(route.erreurs ?? [])]);
    if (acces) erreurs.add(401);
    if (permission) erreurs.add(403);
    if (corps ?? parametres ?? entetes ?? requete) erreurs.add(422);
    const responses: Record<number, ResponseConfig> = {
      [succes.statut ?? 200]: succes.schema
        ? reponseJson(succes.description, succes.schema)
        : {
            description: succes.description,
            ...(image === 'reponse' ? { content: contenuImage } : {}),
            ...(csv === 'reponse' ? { content: contenuCsv } : {}),
          },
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
        ...(image === 'corps' ? { body: { required: true, content: contenuImage } } : {}),
        ...(csv === 'corps' ? { body: { required: true, content: contenuCsv } } : {}),
        ...(parametres ? { params: parametres } : {}),
        ...(entetes ? { headers: entetes } : {}),
        ...(requete ? { query: requete } : {}),
      },
      responses,
    });
  };
}
