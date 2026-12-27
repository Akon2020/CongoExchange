import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { reponseJson, schemaErreur } from '../../documentation/schemas';
import { schemaEnVie, schemaPret } from './sante.schema';

export function documenterSante(registre: OpenAPIRegistry): void {
  registre.registerPath({
    method: 'get',
    path: '/health/live',
    tags: ['Santé'],
    summary: "Indique que le processus de l'API répond",
    responses: { 200: reponseJson("L'API répond.", schemaEnVie) },
  });
  registre.registerPath({
    method: 'get',
    path: '/health/ready',
    tags: ['Santé'],
    summary: "Indique que l'API peut traiter des requêtes",
    responses: {
      200: reponseJson("L'API et la base de données sont disponibles.", schemaPret),
      429: reponseJson('Trop de requêtes.', schemaErreur),
      503: reponseJson('La base de données est indisponible.', schemaErreur),
    },
  });
}
