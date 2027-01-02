import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { creerDescripteur } from '../../documentation/decrire';
import {
  corpsLecture,
  corpsPreference,
  corpsTelephone,
  parametresFile,
  requeteNotifications,
  schemaFiles,
  schemaNonLues,
  schemaNotifications,
  schemaPreferences,
  schemaRelance,
} from './notifications.schema';

export function documenterNotifications(registre: OpenAPIRegistry): void {
  const decrire = creerDescripteur(registre, '/v1/notifications', 'Notifications');
  decrire({
    methode: 'get',
    chemin: '',
    resume: 'Liste les notifications du client',
    acces: 'client',
    requete: requeteNotifications,
    succes: { description: 'Notifications, de la plus récente à la plus ancienne.', schema: schemaNotifications },
  });
  decrire({
    methode: 'get',
    chemin: '/non-lues',
    resume: 'Compte les notifications non lues',
    acces: 'client',
    succes: { description: 'Nombre de notifications non lues.', schema: schemaNonLues },
  });
  decrire({
    methode: 'post',
    chemin: '/lecture',
    resume: 'Marque des notifications comme lues',
    acces: 'client',
    corps: corpsLecture,
    succes: { description: 'Nombre de notifications restant à lire.', schema: schemaNonLues },
  });
  decrire({
    methode: 'get',
    chemin: '/preferences',
    resume: 'Lit les préférences de notification',
    acces: 'client',
    succes: { description: 'Canaux choisis par catégorie.', schema: schemaPreferences },
  });
  decrire({
    methode: 'patch',
    chemin: '/preferences',
    resume: "Modifie les canaux d'une catégorie",
    acces: 'client',
    corps: corpsPreference,
    succes: { description: 'Préférences à jour.', schema: schemaPreferences },
  });
  decrire({
    methode: 'put',
    chemin: '/telephone',
    resume: 'Relie le téléphone connecté à ses notifications',
    description: 'Une déconnexion arrête les notifications sur ce téléphone.',
    acces: 'client',
    corps: corpsTelephone,
    succes: { statut: 204, description: 'Téléphone relié.' },
    erreurs: [409],
  });
  decrire({
    methode: 'delete',
    chemin: '/telephone',
    resume: 'Arrête les notifications sur le téléphone connecté',
    acces: 'client',
    succes: { statut: 204, description: 'Téléphone détaché.' },
    erreurs: [409],
  });

  const decrireFiles = creerDescripteur(registre, '/v1/files-messages', 'Files de messages');
  decrireFiles({
    methode: 'get',
    chemin: '',
    resume: "Lit l'état des files d'envoi",
    acces: 'equipe',
    permission: 'supervision.voir',
    succes: { description: 'Files par canal.', schema: schemaFiles },
  });
  decrireFiles({
    methode: 'post',
    chemin: '/{canal}/relance',
    resume: 'Relance les messages en échec ou abandonnés',
    acces: 'equipe',
    permission: 'supervision.gerer',
    parametres: parametresFile,
    succes: { description: 'Messages remis en file, envoyés dans la minute.', schema: schemaRelance },
  });
}
