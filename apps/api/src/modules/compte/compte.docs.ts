import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { creerDescripteur } from '../../documentation/decrire';
import {
  corpsActivationTotp,
  corpsConfirmation,
  corpsMotDePasse,
  corpsPreferences,
  corpsReglagesSecurite,
  parametresSession,
  schemaCodesSecours,
  schemaCompte,
  schemaPreparationTotp,
  schemaSecuriteClient,
  schemaSessions,
} from './compte.schema';

/** Routes de sécurité communes à `/v1/compte` et à `/v1/equipe/moi`. */
export function documenterSecurite(
  decrire: ReturnType<typeof creerDescripteur>,
  acces: 'client' | 'equipe',
): void {
  decrire({
    methode: 'post',
    chemin: '/mot-de-passe',
    resume: 'Change le mot de passe et ferme les autres sessions',
    acces,
    corps: corpsMotDePasse,
    succes: { statut: 204, description: 'Mot de passe modifié.' },
  });
  decrire({
    methode: 'get',
    chemin: '/sessions',
    resume: 'Liste les sessions ouvertes',
    acces,
    succes: { description: 'Sessions, de la plus récente à la plus ancienne.', schema: schemaSessions },
  });
  decrire({
    methode: 'delete',
    chemin: '/sessions',
    resume: 'Ferme toutes les autres sessions',
    acces,
    succes: { statut: 204, description: 'Autres sessions fermées.' },
  });
  decrire({
    methode: 'delete',
    chemin: '/sessions/{idSession}',
    resume: 'Ferme une session',
    acces,
    parametres: parametresSession,
    succes: { statut: 204, description: 'Session fermée.' },
    erreurs: [404],
  });
  decrire({
    methode: 'post',
    chemin: '/totp/preparation',
    resume: "Prépare l'activation ou le remplacement de l'application d'authentification",
    acces,
    corps: corpsConfirmation,
    succes: { description: "Clé à enregistrer dans l'application.", schema: schemaPreparationTotp },
  });
  decrire({
    methode: 'post',
    chemin: '/totp/activation',
    resume: "Active l'application après un premier code correct",
    description: 'Ferme les autres sessions et remplace les codes de secours.',
    acces,
    corps: corpsActivationTotp,
    succes: { description: 'Application active.', schema: schemaCodesSecours },
    erreurs: [410],
  });
  decrire({
    methode: 'post',
    chemin: '/codes-secours',
    resume: 'Remplace les codes de secours',
    acces,
    corps: corpsConfirmation,
    succes: { description: 'Nouveaux codes.', schema: schemaCodesSecours },
    erreurs: [409],
  });
}

export function documenterCompte(registre: OpenAPIRegistry): void {
  const decrire = creerDescripteur(registre, '/v1/compte', 'Compte client');
  decrire({
    methode: 'get',
    chemin: '',
    resume: 'Lit le compte connecté',
    acces: 'client',
    succes: { description: 'Compte.', schema: schemaCompte },
  });
  decrire({
    methode: 'patch',
    chemin: '/preferences',
    resume: "Modifie la langue, la devise d'affichage ou le thème",
    acces: 'client',
    corps: corpsPreferences,
    succes: { description: 'Compte à jour.', schema: schemaCompte },
  });
  decrire({
    methode: 'get',
    chemin: '/securite',
    resume: 'Lit les réglages de sécurité',
    acces: 'client',
    succes: { description: 'Réglages.', schema: schemaSecuriteClient },
  });
  decrire({
    methode: 'patch',
    chemin: '/securite',
    resume: 'Modifie les réglages de sécurité',
    description: 'Interdire plusieurs appareils ferme aussitôt les autres sessions.',
    acces: 'client',
    corps: corpsReglagesSecurite,
    succes: { description: 'Réglages à jour.', schema: schemaSecuriteClient },
  });
  documenterSecurite(decrire, 'client');
  decrire({
    methode: 'post',
    chemin: '/totp/desactivation',
    resume: "Retire l'application d'authentification",
    acces: 'client',
    corps: corpsConfirmation,
    succes: { statut: 204, description: 'Application retirée.' },
  });
}
