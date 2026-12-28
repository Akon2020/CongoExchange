import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { creerDescripteur } from '../../documentation/decrire';
import { requeteOperations, schemaOperations } from '../operations/operations.schema';
import {
  corpsNote,
  corpsSuspension,
  parametresClient,
  requeteClients,
  requetePage,
  schemaClient,
  schemaClients,
  schemaConnexions,
  schemaNotes,
} from './clients.schema';

export function documenterClients(registre: OpenAPIRegistry): void {
  const decrire = creerDescripteur(registre, '/v1/clients', 'Clients');
  const voir = { methode: 'get', acces: 'equipe', permission: 'clients.voir' } as const;
  const cible = { parametres: parametresClient, erreurs: [404] as [404] };
  decrire({
    ...voir,
    chemin: '',
    resume: "Liste les clients, du plus récent au plus ancien",
    requete: requeteClients,
    succes: { description: 'Clients.', schema: schemaClients },
  });
  decrire({
    ...voir,
    ...cible,
    chemin: '/{idUtilisateur}',
    resume: "Lit la fiche d'un client",
    succes: { description: 'Fiche.', schema: schemaClient },
  });
  decrire({
    ...voir,
    ...cible,
    chemin: '/{idUtilisateur}/operations',
    resume: "Liste les opérations d'un client",
    requete: requeteOperations,
    succes: { description: 'Opérations.', schema: schemaOperations },
  });
  decrire({
    ...voir,
    ...cible,
    chemin: '/{idUtilisateur}/connexions',
    resume: "Liste les tentatives de connexion d'un client",
    requete: requetePage,
    succes: { description: 'Tentatives, de la plus récente à la plus ancienne.', schema: schemaConnexions },
  });
  decrire({
    ...voir,
    ...cible,
    chemin: '/{idUtilisateur}/notes',
    resume: 'Liste les notes internes sur un client',
    requete: requetePage,
    succes: { description: 'Notes, de la plus récente à la plus ancienne.', schema: schemaNotes },
  });
  const agir = { methode: 'post', acces: 'equipe', parametres: parametresClient } as const;
  decrire({
    ...agir,
    permission: 'clients.voir',
    chemin: '/{idUtilisateur}/notes',
    resume: 'Ajoute une note interne, jamais montrée au client',
    description: 'Exige un accès complet, pas seulement en lecture.',
    corps: corpsNote,
    succes: { statut: 204, description: 'Note ajoutée.' },
    erreurs: [404],
  });
  decrire({
    ...agir,
    permission: 'clients.suspendre',
    chemin: '/{idUtilisateur}/suspension',
    resume: 'Suspend un client et ferme ses sessions',
    corps: corpsSuspension,
    succes: { statut: 204, description: 'Client suspendu.' },
    erreurs: [404, 409],
  });
  decrire({
    ...agir,
    permission: 'clients.suspendre',
    chemin: '/{idUtilisateur}/reactivation',
    resume: 'Réactive un client suspendu',
    corps: corpsSuspension,
    succes: { statut: 204, description: 'Client réactivé.' },
    erreurs: [404, 409],
  });
}
