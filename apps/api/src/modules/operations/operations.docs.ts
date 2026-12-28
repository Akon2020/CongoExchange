import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { creerDescripteur } from '../../documentation/decrire';
import { parametresOperation, requeteOperations, schemaOperation, schemaOperations } from './operations.schema';

export function documenterOperations(registre: OpenAPIRegistry): void {
  const decrire = creerDescripteur(registre, '/v1/operations', 'Opérations');
  decrire({
    methode: 'get',
    chemin: '',
    resume: "Liste l'activité du client",
    acces: 'client',
    requete: requeteOperations,
    succes: { description: 'Opérations, de la plus récente à la plus ancienne.', schema: schemaOperations },
  });
  decrire({
    methode: 'get',
    chemin: '/{reference}',
    resume: "Lit le détail et la frise d'une opération",
    acces: 'client',
    parametres: parametresOperation,
    succes: { description: 'Opération.', schema: schemaOperation },
    erreurs: [404],
  });
}
