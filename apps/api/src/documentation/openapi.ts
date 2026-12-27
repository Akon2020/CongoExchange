import { OpenApiGeneratorV31, OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { documenterSante } from '../modules/sante/sante.docs';

/** Chaque module ajoute ici la fonction qui décrit ses routes. */
const documentations = [documenterSante];

export type DocumentOpenApi = ReturnType<OpenApiGeneratorV31['generateDocument']>;

export function genererDocument(): DocumentOpenApi {
  const registre = new OpenAPIRegistry();
  for (const documenter of documentations) documenter(registre);

  return new OpenApiGeneratorV31(registre.definitions).generateDocument({
    openapi: '3.1.0',
    info: {
      title: 'API Congo Exchange',
      version: '0.1.0',
      description:
        'Montants en chaînes décimales, dates ISO 8601 en UTC. Chaque réponse porte un en-tête X-Request-Id.',
    },
    servers: [{ url: '/' }],
  });
}
