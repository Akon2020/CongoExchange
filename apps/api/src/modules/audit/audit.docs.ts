import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { creerDescripteur } from '../../documentation/decrire';
import {
  parametresEvenement,
  requeteAudit,
  schemaDetailEvenement,
  schemaJournal,
  schemaVerification,
} from './audit.schema';

export function documenterAudit(registre: OpenAPIRegistry): void {
  const decrire = creerDescripteur(registre, '/v1/audit', "Journal d'audit");
  const voir = { methode: 'get', acces: 'equipe', permission: 'audit.voir' } as const;
  decrire({
    ...voir,
    chemin: '',
    resume: "Liste les entrées du journal, de la plus récente à la plus ancienne",
    requete: requeteAudit,
    succes: { description: 'Entrées.', schema: schemaJournal },
  });
  decrire({
    ...voir,
    chemin: '/verification',
    resume: "Recalcule la chaîne d'empreintes du journal",
    succes: { description: 'Résultat du contrôle.', schema: schemaVerification },
  });
  decrire({
    ...voir,
    chemin: '/{idEvenementAudit}',
    resume: 'Lit une entrée du journal',
    parametres: parametresEvenement,
    succes: { description: 'Entrée.', schema: schemaDetailEvenement },
    erreurs: [404],
  });
}
