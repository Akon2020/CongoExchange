import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { creerDescripteur } from '../../documentation/decrire';
import {
  corpsConnexion,
  corpsEmail,
  corpsRafraichissement,
  corpsReinitialisation,
  schemaRafraichissement,
} from '../auth/auth.schema';
import { documenterSecurite } from '../compte/compte.docs';
import { schemaEtatSecurite } from '../compte/compte.schema';
import {
  corpsAcceptation,
  corpsActivationEquipe,
  corpsInvitation,
  corpsJetonInvitation,
  corpsMotif,
  corpsPreferences,
  corpsProfil,
  corpsRole,
  corpsValidationTotp,
  parametresInvitation,
  parametresMembre,
  schemaConnexionEquipe,
  schemaInvitationEnvoyee,
  schemaInvitationRecue,
  schemaInvitations,
  schemaMembres,
  schemaPreferences,
  schemaProfil,
  schemaRoles,
} from './equipe.schema';

function documenterAuthEquipe(registre: OpenAPIRegistry): void {
  const decrire = creerDescripteur(registre, '/v1/equipe/auth', "Authentification de l'équipe");
  const succesConnexion = { description: 'Session ouverte ou étape suivante.', schema: schemaConnexionEquipe };
  decrire({
    methode: 'post',
    chemin: '/connexion',
    resume: 'Connecte un membre',
    description:
      "`totp` : saisir un code. `activationTotp` : lier d'abord une application d'authentification, " +
      'à la première connexion ou après une réinitialisation.',
    corps: corpsConnexion,
    succes: succesConnexion,
    erreurs: [401, 403],
  });
  decrire({
    methode: 'post',
    chemin: '/connexion/validation',
    resume: "Valide le code de l'application ou un code de secours",
    corps: corpsValidationTotp,
    succes: succesConnexion,
    erreurs: [401, 410],
  });
  decrire({
    methode: 'post',
    chemin: '/totp/activation',
    resume: "Lie l'application d'authentification et ouvre la session",
    description: 'Les codes de secours ne sont renvoyés que cette fois.',
    corps: corpsActivationEquipe,
    succes: succesConnexion,
    erreurs: [410],
  });
  decrire({
    methode: 'post',
    chemin: '/invitation',
    resume: 'Lit une invitation à partir du jeton de son lien',
    corps: corpsJetonInvitation,
    succes: { description: 'Invitation.', schema: schemaInvitationRecue },
    erreurs: [410],
  });
  decrire({
    methode: 'post',
    chemin: '/invitation/acceptation',
    resume: 'Choisit le mot de passe et crée le compte du membre',
    corps: corpsAcceptation,
    succes: succesConnexion,
    erreurs: [410],
  });
  decrire({
    methode: 'post',
    chemin: '/rafraichissement',
    resume: "Renouvelle les jetons d'une session",
    description: "À n'appeler que lorsque le membre utilise le back-office : chaque appel compte comme une activité.",
    corps: corpsRafraichissement,
    succes: { description: 'Jetons renouvelés.', schema: schemaRafraichissement },
    erreurs: [401, 403],
  });
  decrire({
    methode: 'post',
    chemin: '/deconnexion',
    resume: 'Ferme la session',
    corps: corpsRafraichissement,
    succes: { statut: 204, description: 'Session fermée.' },
    erreurs: [403],
  });
  decrire({
    methode: 'post',
    chemin: '/mot-de-passe-oublie',
    resume: 'Envoie un lien de réinitialisation',
    description: "La réponse est la même si aucun compte n'existe.",
    corps: corpsEmail,
    succes: { statut: 202, description: 'Demande prise en compte.' },
  });
  decrire({
    methode: 'post',
    chemin: '/reinitialisation',
    resume: 'Choisit un nouveau mot de passe',
    description: "N'ouvre pas de session : la validation en deux étapes reste exigée à la connexion.",
    corps: corpsReinitialisation,
    succes: { statut: 204, description: 'Mot de passe modifié.' },
    erreurs: [410],
  });
}

function documenterProfil(registre: OpenAPIRegistry): void {
  const decrire = creerDescripteur(registre, '/v1/equipe/moi', 'Mon profil');
  const acces = 'equipe';
  decrire({
    methode: 'get',
    chemin: '',
    resume: 'Lit le profil, le rôle et les permissions du membre connecté',
    acces,
    succes: { description: 'Profil.', schema: schemaProfil },
  });
  decrire({
    methode: 'patch',
    chemin: '',
    resume: 'Modifie le profil',
    acces,
    corps: corpsProfil,
    succes: { description: 'Profil à jour.', schema: schemaProfil },
  });
  decrire({
    methode: 'get',
    chemin: '/securite',
    resume: "Lit l'état de la sécurité du compte",
    acces,
    succes: { description: 'État.', schema: schemaEtatSecurite },
  });
  decrire({
    methode: 'get',
    chemin: '/notifications',
    resume: 'Lit les notifications choisies',
    acces,
    succes: { description: 'Préférences.', schema: schemaPreferences },
  });
  decrire({
    methode: 'put',
    chemin: '/notifications',
    resume: 'Modifie les notifications choisies',
    acces,
    corps: corpsPreferences,
    succes: { description: 'Préférences à jour.', schema: schemaPreferences },
  });
  documenterSecurite(decrire, acces);
}

function documenterMembres(registre: OpenAPIRegistry): void {
  const decrire = creerDescripteur(registre, '/v1/equipe', 'Équipe et rôles');
  const voir = { acces: 'equipe', permission: 'equipe.voir' } as const;
  const gerer = { acces: 'equipe', permission: 'equipe.gerer' } as const;
  decrire({
    methode: 'get',
    chemin: '/membres',
    resume: "Liste les membres de l'équipe",
    ...voir,
    succes: { description: 'Membres.', schema: schemaMembres },
  });
  decrire({
    methode: 'get',
    chemin: '/roles',
    resume: 'Lit la matrice des rôles',
    ...voir,
    succes: { description: 'Permissions et rôles.', schema: schemaRoles },
  });
  decrire({
    methode: 'patch',
    chemin: '/membres/{idMembre}',
    resume: "Change le rôle d'un membre",
    ...gerer,
    parametres: parametresMembre,
    corps: corpsRole,
    succes: { statut: 204, description: 'Rôle modifié.' },
    erreurs: [404, 409],
  });
  const actions = [
    ['suspension', 'Suspend un membre et ferme ses sessions'],
    ['reactivation', 'Réactive un membre suspendu'],
    ['desactivation', 'Désactive définitivement un membre'],
    ['reinitialisation-totp', "Retire l'application d'authentification d'un membre qui l'a perdue"],
  ] as const;
  for (const [chemin, resume] of actions) {
    decrire({
      methode: 'post',
      chemin: `/membres/{idMembre}/${chemin}`,
      resume,
      ...gerer,
      parametres: parametresMembre,
      corps: corpsMotif,
      succes: { statut: 204, description: 'Action effectuée.' },
      erreurs: [404, 409],
    });
  }
  decrire({
    methode: 'get',
    chemin: '/invitations',
    resume: 'Liste les invitations sans réponse',
    ...voir,
    succes: { description: 'Invitations.', schema: schemaInvitations },
  });
  decrire({
    methode: 'post',
    chemin: '/invitations',
    resume: 'Invite un membre',
    description: "Annule l'invitation précédente envoyée à la même adresse.",
    ...gerer,
    corps: corpsInvitation,
    succes: { statut: 201, description: 'Invitation créée.', schema: schemaInvitationEnvoyee },
    erreurs: [409],
  });
  decrire({
    methode: 'post',
    chemin: '/invitations/{idInvitation}/renvoi',
    resume: 'Renvoie une invitation avec un nouveau lien',
    ...gerer,
    parametres: parametresInvitation,
    succes: { description: 'Invitation renvoyée.', schema: schemaInvitationEnvoyee },
    erreurs: [404],
  });
  decrire({
    methode: 'delete',
    chemin: '/invitations/{idInvitation}',
    resume: 'Annule une invitation',
    ...gerer,
    parametres: parametresInvitation,
    succes: { statut: 204, description: 'Invitation annulée.' },
    erreurs: [404],
  });
}

export function documenterEquipe(registre: OpenAPIRegistry): void {
  documenterAuthEquipe(registre);
  documenterProfil(registre);
  documenterMembres(registre);
}
