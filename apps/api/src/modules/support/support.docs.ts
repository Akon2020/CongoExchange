import type { OpenAPIRegistry } from '@asteasolutions/zod-to-openapi';
import { creerDescripteur } from '../../documentation/decrire';
import {
  corpsMessage,
  corpsPriseEnChargeTicket,
  corpsReponse,
  corpsTicket,
  parametresPiece,
  parametresTicket,
  requeteSupport,
  requeteTickets,
  schemaPieceEnvoyee,
  schemaReponsesTypes,
  schemaResumeSupport,
  schemaTicket,
  schemaTickets,
  schemaTicketsSupport,
  schemaTicketSupport,
} from './support.schema';

export function documenterSupport(registre: OpenAPIRegistry): void {
  documenterTickets(creerDescripteur(registre, '/v1/tickets', 'Assistance'));
  documenterEquipe(creerDescripteur(registre, '/v1/support', 'Support'));
}

type Descripteur = ReturnType<typeof creerDescripteur>;

const PIECE = {
  methode: 'post',
  chemin: '/pieces',
  resume: 'Envoie une image à joindre à un message',
  description: "JPG ou PNG. Sans message, l'image est effacée après 24 heures.",
  image: 'corps',
  succes: { statut: 201, description: 'Image reçue.', schema: schemaPieceEnvoyee },
  erreurs: [413, 422],
} as const;

function documenterTickets(decrire: Descripteur): void {
  decrire({
    methode: 'get',
    chemin: '',
    resume: 'Liste les demandes du client',
    acces: 'client',
    requete: requeteTickets,
    succes: { description: 'Demandes, de la plus récente à la plus ancienne.', schema: schemaTickets },
  });
  decrire({
    methode: 'post',
    chemin: '',
    resume: 'Ouvre une demande',
    acces: 'client',
    corps: corpsTicket,
    succes: { statut: 201, description: 'Demande ouverte.', schema: schemaTicket },
    erreurs: [404],
  });
  decrire({ ...PIECE, erreurs: [...PIECE.erreurs], acces: 'client' });
  decrire({
    methode: 'get',
    chemin: '/{reference}',
    resume: 'Lit une demande et ses messages',
    acces: 'client',
    parametres: parametresTicket,
    succes: { description: 'Demande, sans les notes internes.', schema: schemaTicket },
    erreurs: [404],
  });
  decrire({
    methode: 'post',
    chemin: '/{reference}/messages',
    resume: 'Répond, et rouvre une demande résolue',
    acces: 'client',
    parametres: parametresTicket,
    corps: corpsMessage,
    succes: { statut: 201, description: 'Demande à jour.', schema: schemaTicket },
    erreurs: [404, 409],
  });
  decrire({
    methode: 'get',
    chemin: '/{reference}/pieces/{idPieceJointe}',
    resume: 'Lit une image jointe',
    acces: 'client',
    parametres: parametresPiece,
    image: 'reponse',
    succes: { description: 'Image.' },
    erreurs: [404],
  });
}

function documenterEquipe(decrire: Descripteur): void {
  const voir = { acces: 'equipe', permission: 'support.voir' } as const;
  const repondre = { acces: 'equipe', permission: 'support.repondre' } as const;
  decrire({
    ...voir,
    methode: 'get',
    chemin: '/resume',
    resume: 'Compte les demandes ouvertes',
    succes: { description: 'Compteurs de la file.', schema: schemaResumeSupport },
  });
  decrire({
    ...voir,
    methode: 'get',
    chemin: '/tickets',
    resume: 'Liste les demandes des clients',
    requete: requeteSupport,
    succes: { description: 'Demandes, de la plus récente à la plus ancienne.', schema: schemaTicketsSupport },
  });
  decrire({
    ...voir,
    methode: 'get',
    chemin: '/tickets/{reference}',
    resume: 'Lit une demande, ses messages et ses notes internes',
    parametres: parametresTicket,
    succes: { description: 'Demande.', schema: schemaTicketSupport },
    erreurs: [404],
  });
  decrire({
    ...voir,
    methode: 'get',
    chemin: '/tickets/{reference}/pieces/{idPieceJointe}',
    resume: 'Lit une image jointe',
    description: "Chaque lecture est inscrite dans le journal d'audit.",
    parametres: parametresPiece,
    image: 'reponse',
    succes: { description: 'Image.' },
    erreurs: [404],
  });
  decrire({
    ...repondre,
    methode: 'get',
    chemin: '/reponses-types',
    resume: 'Liste les réponses types',
    succes: { description: 'Réponses actives.', schema: schemaReponsesTypes },
  });
  decrire({ ...PIECE, erreurs: [...PIECE.erreurs], ...repondre });
  decrire({
    ...repondre,
    methode: 'post',
    chemin: '/tickets/{reference}/prise-en-charge',
    resume: 'Prend une demande en charge',
    parametres: parametresTicket,
    corps: corpsPriseEnChargeTicket,
    succes: { description: 'Demande à jour.', schema: schemaTicketSupport },
    erreurs: [404, 409],
  });
  decrire({
    ...repondre,
    methode: 'post',
    chemin: '/tickets/{reference}/messages',
    resume: 'Répond au client ou ajoute une note interne',
    description: 'Le client est prévenu de la réponse, jamais de la note.',
    parametres: parametresTicket,
    corps: corpsReponse,
    succes: { description: 'Demande à jour.', schema: schemaTicketSupport },
    erreurs: [404, 409],
  });
  decrire({
    ...repondre,
    methode: 'post',
    chemin: '/tickets/{reference}/resolution',
    resume: 'Marque une demande comme résolue',
    parametres: parametresTicket,
    succes: { description: 'Demande à jour.', schema: schemaTicketSupport },
    erreurs: [404, 409],
  });
}
