import { OpenApiGeneratorV31, OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { documenterAudit } from '../modules/audit/audit.docs';
import { documenterAuth } from '../modules/auth/auth.docs';
import { COOKIES } from '../modules/auth/cookies';
import { documenterClients } from '../modules/clients/clients.docs';
import { documenterCompte } from '../modules/compte/compte.docs';
import { documenterComptesMobileMoney } from '../modules/comptesMobileMoney/comptesMobileMoney.docs';
import { documenterConfiguration } from '../modules/configuration/configuration.docs';
import { documenterGestion } from '../modules/configuration/gestion.docs';
import { documenterCours } from '../modules/cours/cours.docs';
import { documenterEquipe } from '../modules/equipe/equipe.docs';
import { documenterIdentite } from '../modules/identite/identite.docs';
import { documenterSuiviOperations } from '../modules/operations/suivi.docs';
import { documenterOperations } from '../modules/operations/operations.docs';
import { documenterLitiges } from '../modules/litiges/litiges.docs';
import { documenterRapprochement } from '../modules/rapprochement/rapprochement.docs';
import { documenterNotifications } from '../modules/notifications/notifications.docs';
import { documenterPortefeuille } from '../modules/portefeuille/portefeuille.docs';
import { documenterSante } from '../modules/sante/sante.docs';
import { documenterSupport } from '../modules/support/support.docs';

/** Chaque module ajoute ici la fonction qui décrit ses routes. */
const documentations = [
  documenterSante,
  documenterConfiguration,
  documenterGestion,
  documenterCours,
  documenterPortefeuille,
  documenterOperations,
  documenterSuiviOperations,
  documenterComptesMobileMoney,
  documenterAuth,
  documenterCompte,
  documenterNotifications,
  documenterSupport,
  documenterLitiges,
  documenterRapprochement,
  documenterIdentite,
  documenterEquipe,
  documenterClients,
  documenterAudit,
];

export type DocumentOpenApi = ReturnType<OpenApiGeneratorV31['generateDocument']>;

export function genererDocument(): DocumentOpenApi {
  const registre = new OpenAPIRegistry();
  for (const type of ['client', 'equipe'] as const) {
    registre.registerComponent('securitySchemes', `jeton-${type}`, { type: 'http', scheme: 'bearer' });
    registre.registerComponent('securitySchemes', `cookie-${type}`, {
      type: 'apiKey',
      in: 'cookie',
      name: COOKIES[type].acces,
    });
  }
  for (const documenter of documentations) documenter(registre);

  return new OpenApiGeneratorV31(registre.definitions).generateDocument({
    openapi: '3.1.0',
    info: {
      title: 'API Congo Exchange',
      version: '0.1.0',
      description:
        'Montants en chaînes décimales, dates ISO 8601 en UTC. Chaque réponse porte un en-tête X-Request-Id. ' +
        'En-têtes envoyés par les applications : X-Platform (web, android, ios, backoffice ; obligatoire pour ' +
        'modifier des données avec une session en cookie), X-App-Version, et sur mobile X-Device-Id et X-Device-Name.',
    },
    servers: [{ url: '/' }],
  });
}
