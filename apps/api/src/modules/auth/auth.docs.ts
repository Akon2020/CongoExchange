import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { creerDescripteur } from '../../documentation/decrire';
import {
  corpsChangementEmail,
  corpsCodeReinitialisation,
  corpsConnexion,
  corpsEmail,
  corpsInscription,
  corpsJetonEtape,
  corpsRafraichissement,
  corpsReinitialisation,
  corpsValidation,
  corpsVerificationEmail,
  schemaConnexion,
  schemaDemandeReinitialisation,
  schemaEtapeAttendue,
  schemaJetonReinitialisation,
  schemaRafraichissement,
} from './auth.schema';

export function documenterAuth(registre: OpenAPIRegistry): void {
  const decrire = creerDescripteur(registre, '/v1/auth', 'Authentification');
  decrire({
    methode: 'post',
    chemin: '/inscription',
    resume: 'Crée un compte et envoie le code de vérification',
    description: "Une inscription dont l'email n'a jamais été vérifié peut être recommencée.",
    corps: corpsInscription,
    succes: { statut: 201, description: 'Code envoyé.', schema: schemaEtapeAttendue },
    erreurs: [409, 503],
  });
  decrire({
    methode: 'patch',
    chemin: '/inscription/email',
    resume: "Corrige l'adresse email avant sa vérification",
    corps: corpsChangementEmail,
    succes: { description: 'Code envoyé à la nouvelle adresse.', schema: schemaEtapeAttendue },
    erreurs: [409, 410, 503],
  });
  decrire({
    methode: 'post',
    chemin: '/inscription/verification',
    resume: "Vérifie l'email et ouvre la session",
    corps: corpsVerificationEmail,
    succes: { description: 'Email vérifié.', schema: schemaConnexion },
    erreurs: [410],
  });
  decrire({
    methode: 'post',
    chemin: '/connexion',
    resume: 'Connecte un client',
    description:
      "Ouvre la session (`etape: terminee`) ou annonce l'étape suivante. " +
      'Après un échec, `details.essaisRestants` indique les essais avant blocage. ' +
      "Un compte bloqué renvoie `COMPTE_BLOQUE` et `details.secondesAvantDeblocage`.",
    corps: corpsConnexion,
    succes: { description: 'Session ouverte ou étape suivante.', schema: schemaConnexion },
    erreurs: [401, 403, 503],
  });
  decrire({
    methode: 'post',
    chemin: '/connexion/validation',
    resume: "Valide le code reçu par email, celui de l'application d'authentification ou un code de secours",
    corps: corpsValidation,
    succes: { description: 'Session ouverte.', schema: schemaConnexion },
    erreurs: [401, 410],
  });
  decrire({
    methode: 'post',
    chemin: '/renvoi-code',
    resume: 'Envoie un nouveau code et annule le précédent',
    corps: corpsJetonEtape,
    succes: { description: 'Code envoyé.', schema: schemaEtapeAttendue },
    erreurs: [410, 503],
  });
  decrire({
    methode: 'post',
    chemin: '/rafraichissement',
    resume: "Renouvelle les jetons d'une session",
    description:
      "Web : jeton lu et déposé en cookie, corps vide. Mobile : jeton dans le corps. À n'appeler que lorsque " +
      "le client utilise l'application : chaque appel compte comme une activité.",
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
    resume: 'Envoie un lien (web) ou un code (mobile) de réinitialisation',
    description: "La réponse est la même si aucun compte n'existe.",
    corps: corpsEmail,
    succes: { statut: 202, description: 'Demande prise en compte.', schema: schemaDemandeReinitialisation },
  });
  decrire({
    methode: 'post',
    chemin: '/mot-de-passe-oublie/verification',
    resume: 'Échange le code reçu contre un jeton de réinitialisation',
    corps: corpsCodeReinitialisation,
    succes: { description: 'Code correct.', schema: schemaJetonReinitialisation },
  });
  decrire({
    methode: 'post',
    chemin: '/reinitialisation',
    resume: 'Choisit un nouveau mot de passe et ferme toutes les sessions',
    corps: corpsReinitialisation,
    succes: { statut: 204, description: 'Mot de passe modifié.' },
    erreurs: [410],
  });
}
