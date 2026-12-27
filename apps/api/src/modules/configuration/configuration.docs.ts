import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { creerDescripteur } from '../../documentation/decrire';
import { schemaConfigurationPublique, schemaPays } from './configuration.schema';

export function documenterConfiguration(registre: OpenAPIRegistry): void {
  const decrire = creerDescripteur(registre, '/v1', 'Configuration');
  decrire({
    methode: 'get',
    chemin: '/config/public',
    resume: 'Lit les paramètres publics, par clé',
    succes: { description: 'Paramètres.', schema: schemaConfigurationPublique },
  });
  decrire({
    methode: 'get',
    chemin: '/pays',
    resume: 'Liste les pays servis',
    succes: { description: "Pays, dans l'ordre d'affichage.", schema: schemaPays },
  });
}
