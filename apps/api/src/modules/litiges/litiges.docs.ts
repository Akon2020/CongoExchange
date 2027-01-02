import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { creerDescripteur } from '../../documentation/decrire';
import type { z } from '../../lib/zod';
import {
  corpsAjustement,
  corpsControlesLitige,
  corpsExecution,
  corpsLitige,
  corpsMessageLitige,
  corpsPriseEnChargeLitige,
  corpsRattachement,
  corpsRefusRemboursement,
  corpsRemboursement,
  parametresAjustement,
  parametresLitige,
  parametresPieceLitige,
  requeteAjustements,
  requeteLitiges,
  requetePieceLitige,
  requeteResumeLitiges,
  schemaAjustement,
  schemaAjustements,
  schemaLitige,
  schemaLitiges,
  schemaResumeLitiges,
} from './litiges.schema';

export function documenterLitiges(registre: OpenAPIRegistry): void {
  const decrire = creerDescripteur(registre, '/v1/litiges', 'Litiges et remboursements');
  const voir = { acces: 'equipe', permission: 'litiges.voir' } as const;
  const traiter = { acces: 'equipe', permission: 'litiges.traiter' } as const;
  decrire({
    ...voir,
    methode: 'get',
    chemin: '',
    resume: 'Liste les litiges',
    requete: requeteLitiges,
    succes: { description: 'Litiges, du plus récent au plus ancien.', schema: schemaLitiges },
  });
  decrire({
    ...voir,
    methode: 'get',
    chemin: '/resume',
    resume: 'Compte les litiges et les remboursements',
    requete: requeteResumeLitiges,
    succes: { description: 'Compteurs.', schema: schemaResumeLitiges },
  });
  decrire({
    ...traiter,
    methode: 'post',
    chemin: '',
    resume: 'Ouvre un litige',
    corps: corpsLitige,
    succes: { statut: 201, description: 'Litige ouvert.', schema: schemaLitige },
  });
  decrire({
    ...voir,
    methode: 'get',
    chemin: '/{reference}',
    resume: 'Lit un litige, ses preuves et son remboursement',
    parametres: parametresLitige,
    succes: { description: 'Litige.', schema: schemaLitige },
    erreurs: [404],
  });
  decrire({
    ...voir,
    methode: 'get',
    chemin: '/{reference}/pieces/{idPieceLitige}',
    resume: 'Lit une preuve',
    description: "Chaque lecture est inscrite dans le journal d'audit.",
    parametres: parametresPieceLitige,
    image: 'reponse',
    succes: { description: 'Image.' },
    erreurs: [404],
  });

  const action = (
    chemin: string,
    resume: string,
    options: {
      corps?: z.ZodType;
      requete?: z.ZodObject;
      image?: 'corps';
      description?: string;
      permission?: string;
    } = {},
  ) =>
    decrire({
      ...traiter,
      ...options,
      methode: 'post',
      chemin: `/{reference}${chemin}`,
      resume,
      parametres: parametresLitige,
      succes: { description: 'Litige à jour.', schema: schemaLitige },
      erreurs: [404, 409, ...(options.image ? [413 as const] : [])],
    });
  const payer = { permission: 'remboursements.valider' };
  action('/prise-en-charge', 'Prend un litige en charge', { corps: corpsPriseEnChargeLitige });
  action('/rattachement', 'Relie un litige à une opération ou à un client', { corps: corpsRattachement });
  action('/controles', 'Coche les vérifications', { corps: corpsControlesLitige });
  action('/pieces', 'Joint une preuve', { image: 'corps', requete: requetePieceLitige });
  action('/precision', 'Demande une précision au client', { corps: corpsMessageLitige });
  action('/reprise', "Reprend l'analyse après la réponse du client");
  action('/refus', 'Refuse un litige', { corps: corpsMessageLitige });
  action('/cloture', 'Ferme un litige réglé sans remboursement', { corps: corpsMessageLitige });
  action('/remboursement', 'Propose un remboursement', {
    corps: corpsRemboursement,
    description: 'Exige un client et toutes les vérifications.',
  });
  action('/remboursement/validation', 'Valide un remboursement', {
    ...payer,
    description: 'Par une autre personne que celle qui le propose.',
  });
  action('/remboursement/refus', "Refuse un remboursement et renvoie le litige à l'analyse", {
    ...payer,
    corps: corpsRefusRemboursement,
  });
  action('/remboursement/execution', 'Enregistre le paiement du client et ferme le litige', {
    ...payer,
    corps: corpsExecution,
  });
  documenterAjustements(creerDescripteur(registre, '/v1/ajustements', 'Ajustements de solde'));
}

function documenterAjustements(decrire: ReturnType<typeof creerDescripteur>): void {
  decrire({
    methode: 'get',
    chemin: '',
    resume: 'Liste les ajustements de solde',
    acces: 'equipe',
    permission: 'clients.voir',
    requete: requeteAjustements,
    succes: { description: 'Ajustements, du plus récent au plus ancien.', schema: schemaAjustements },
  });
  decrire({
    methode: 'post',
    chemin: '',
    resume: 'Demande un ajustement de solde',
    description: "Il s'applique après l'accord d'une autre personne.",
    acces: 'equipe',
    permission: 'clients.ajusterSolde',
    corps: corpsAjustement,
    succes: { statut: 201, description: 'Demande enregistrée.', schema: schemaAjustement },
  });
  const decision = {
    methode: 'post',
    acces: 'equipe',
    permission: 'clients.approuverAjustement',
    parametres: parametresAjustement,
  } as const;
  decrire({
    ...decision,
    chemin: '/{idAjustementSolde}/approbation',
    resume: 'Approuve et applique un ajustement',
    succes: { description: 'Ajustement appliqué.', schema: schemaAjustement },
    erreurs: [404, 409],
  });
  decrire({
    ...decision,
    chemin: '/{idAjustementSolde}/refus',
    resume: 'Refuse un ajustement',
    corps: corpsRefusRemboursement,
    succes: { description: 'Ajustement refusé.', schema: schemaAjustement },
    erreurs: [404, 409],
  });
}
