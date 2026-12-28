import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { creerDescripteur } from '../../documentation/decrire';
import {
  corpsDecision,
  corpsDemandeIdentite,
  parametresFace,
  parametresImage,
  parametresVerification,
  requeteVerifications,
  schemaIdentite,
  schemaImageEnvoyee,
  schemaResumeVerifications,
  schemaVerification,
  schemaVerifications,
} from './identite.schema';

export function documenterIdentite(registre: OpenAPIRegistry): void {
  const client = creerDescripteur(registre, '/v1/identite', "Vérification d'identité");
  client({
    methode: 'get',
    chemin: '',
    acces: 'client',
    resume: "Lit l'état de la vérification d'identité",
    succes: { description: 'État et dernière demande.', schema: schemaIdentite },
  });
  client({
    methode: 'post',
    chemin: '/images/{face}',
    acces: 'client',
    resume: "Envoie une photo du document, un selfie ou un justificatif",
    description:
      "Le corps est l'image, en JPG ou PNG. Taille maximale : paramètre `fichiers.tailleMaxKycMo`. " +
      "Sans demande, l'image est effacée après 24 heures ; seules les 6 dernières sont gardées.",
    image: 'corps',
    parametres: parametresFace,
    succes: { statut: 201, description: 'Image reçue.', schema: schemaImageEnvoyee },
    erreurs: [413],
  });
  client({
    methode: 'post',
    chemin: '/demandes',
    acces: 'client',
    resume: 'Demande la vérification avec les images envoyées',
    corps: corpsDemandeIdentite,
    succes: { statut: 201, description: 'Demande enregistrée.', schema: schemaIdentite },
    erreurs: [409],
  });

  const equipe = creerDescripteur(registre, '/v1/verifications-identite', "Vérification d'identité (équipe)");
  const voir = { methode: 'get', acces: 'equipe', permission: 'kyc.voir' } as const;
  equipe({
    ...voir,
    chemin: '',
    resume: 'Liste les demandes à traiter, ou déjà traitées',
    description: "À traiter : de la plus ancienne à la plus récente. Traitées : l'inverse.",
    requete: requeteVerifications,
    succes: { description: 'Demandes.', schema: schemaVerifications },
  });
  equipe({
    ...voir,
    chemin: '/resume',
    resume: 'Compte les demandes et mesure le délai de traitement',
    succes: { description: 'Chiffres de la file.', schema: schemaResumeVerifications },
  });
  equipe({
    ...voir,
    chemin: '/{idVerificationIdentite}',
    resume: 'Lit une demande',
    parametres: parametresVerification,
    succes: { description: 'Demande.', schema: schemaVerification },
    erreurs: [404],
  });
  equipe({
    ...voir,
    chemin: '/{idVerificationIdentite}/images/{face}',
    resume: 'Lit une image de la demande',
    description: "Chaque lecture est inscrite dans le journal d'audit.",
    parametres: parametresImage,
    image: 'reponse',
    succes: { description: 'Image.' },
    erreurs: [404],
  });
  equipe({
    methode: 'post',
    acces: 'equipe',
    permission: 'kyc.decider',
    chemin: '/{idVerificationIdentite}/decision',
    resume: 'Valide, refuse ou demande un nouveau document',
    description:
      'Valider exige tous les contrôles attendus et relève le niveau du client. Le client est prévenu par email.',
    parametres: parametresVerification,
    corps: corpsDecision,
    succes: { description: 'Demande après la décision.', schema: schemaVerification },
    erreurs: [404, 409],
  });
}
