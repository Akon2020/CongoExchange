import {
  MOTIFS_AJUSTEMENT,
  MOTIFS_LITIGE,
  ORIGINES_LITIGE,
  PAYEURS_FRAIS,
  STATUTS_AJUSTEMENT,
  STATUTS_LITIGE,
  STATUTS_REMBOURSEMENT,
} from '../../db/models';
import { champDate, champDecimal, champIdentifiant, champMotif } from '../../lib/champs';
import { z } from '../../lib/zod';
import { champAdresse, champIdTransaction, champTxid } from '../operations/creation.schema';

/** Vérifications faites avant de proposer un remboursement, d'après la maquette. */
export const CONTROLES_LITIGE = ['paiementAuReleve', 'livraisonVerifiee', 'titulaireVerifie'] as const;
export type ControleLitige = (typeof CONTROLES_LITIGE)[number];

const champMontant = champDecimal(18, 18).refine((montant) => Number(montant) > 0, 'Montant supérieur à zéro attendu');
const champUnite = z
  .string()
  .regex(/^[A-Z0-9]{2,10}$/)
  .openapi({ example: 'USD' });
const champReferenceOperation = z
  .string()
  .regex(/^[A-Z0-9-]{3,20}$/)
  .openapi({ example: 'CE-48213' });
const champMessage = z.string().trim().min(3).max(1000).openapi({ description: 'Texte envoyé au client.' });

export const parametresLitige = z.object({
  reference: z
    .string()
    .regex(/^L-\d{4,15}$/)
    .openapi({ example: 'L-0231' }),
});
export const parametresPieceLitige = parametresLitige.extend({ idPieceLitige: champIdentifiant });
export const requetePieceLitige = z.object({
  description: z.string().trim().min(1).max(160).optional().openapi({ example: 'Paiement 1' }),
});

export const corpsLitige = z
  .object({
    motif: z.enum(MOTIFS_LITIGE),
    description: z
      .string()
      .trim()
      .min(3)
      .max(4000)
      .openapi({ description: "Message du client ou constat de l'équipe." }),
    origine: z.enum(['client', 'equipe']).default('equipe'),
    operation: champReferenceOperation.optional(),
    idUtilisateur: champIdentifiant.optional().openapi({ description: "Inutile si l'opération est indiquée." }),
    montantEnJeu: champMontant.optional(),
    uniteMontant: champUnite.optional(),
  })
  .refine(({ montantEnJeu, uniteMontant }) => (montantEnJeu === undefined) === (uniteMontant === undefined), {
    path: ['uniteMontant'],
    message: 'Le montant et son unité vont ensemble',
  })
  .openapi('NouveauLitige');
export type NouveauLitige = Omit<z.output<typeof corpsLitige>, 'origine'> & {
  origine: (typeof ORIGINES_LITIGE)[number];
};

export const corpsRattachement = z
  .object({ operation: champReferenceOperation, idUtilisateur: champIdentifiant })
  .partial()
  .refine((valeurs) => Object.keys(valeurs).length === 1, 'Indiquez une opération ou un client')
  .openapi('RattachementLitige');
export type Rattachement = z.output<typeof corpsRattachement>;

export const corpsPriseEnChargeLitige = z
  .object({ reprendre: z.boolean().default(false) })
  .openapi('PriseEnChargeLitige');
export const corpsControlesLitige = z
  .object({ controles: z.partialRecord(z.enum(CONTROLES_LITIGE), z.boolean()) })
  .openapi('ControlesLitige');
export const corpsMessageLitige = z.object({ message: champMessage }).openapi('MessageLitige');

export const corpsRemboursement = z
  .object({
    montant: champMontant,
    idCompteMobileMoney: champIdentifiant.optional().openapi({ description: 'Pour un remboursement en USD.' }),
    crypto: z
      .object({ symbole: champUnite, reseau: z.string().regex(/^[\w-]{2,20}$/), adresse: champAdresse })
      .optional()
      .openapi({ description: 'Pour un remboursement en crypto.' }),
    fraisOperateurACharge: z.enum(PAYEURS_FRAIS).default('congoExchange'),
    message: champMessage,
  })
  .refine(({ idCompteMobileMoney, crypto }) => (idCompteMobileMoney === undefined) !== (crypto === undefined), {
    path: ['idCompteMobileMoney'],
    message: 'Choisissez un compte Mobile Money ou une adresse crypto',
  })
  .openapi('PropositionRemboursement');
export type PropositionRemboursement = z.output<typeof corpsRemboursement>;

export const corpsRefusRemboursement = z.object({ motif: champMotif }).openapi('RefusRemboursement');
export const corpsExecution = z
  .object({ idTransaction: champIdTransaction, txid: champTxid })
  .partial()
  .refine((valeurs) => Object.keys(valeurs).length === 1, "Indiquez l'identifiant du paiement ou de la transaction")
  .openapi('ExecutionRemboursement', {
    description: '`idTransaction` pour un paiement Mobile Money, `txid` pour un envoi de cryptos.',
  });
export type Execution = z.output<typeof corpsExecution>;

const recherche = z.string().trim().min(2).max(80).optional();
const page = {
  curseur: champIdentifiant.optional(),
  limite: z.coerce.number().int().min(1).max(100).default(20),
};
export const requeteLitiges = z.object({
  vue: z.enum(['ouverts', 'aMoi', 'clos']).default('ouverts'),
  recherche: recherche.openapi({ description: 'Référence, nom du client ou opération.' }),
  ...page,
});
export type FiltresLitiges = z.output<typeof requeteLitiges>;
export const requeteResumeLitiges = z.object({
  debutMois: z.iso.datetime().openapi({ description: "Premier instant du mois, à l'heure locale du membre." }),
});

const reference = z.string().openapi({ example: 'L-0231' });
const decimal = z.string().openapi({ example: '52.5' });
const membre = z.object({ idMembre: champIdentifiant, nom: z.string() }).nullable();
const client = z.object({ idUtilisateur: champIdentifiant, nom: z.string() }).nullable();
const resume = {
  reference,
  motif: z.enum(MOTIFS_LITIGE),
  statut: z.enum(STATUTS_LITIGE),
  client,
  operation: z.object({ reference: z.string(), type: z.string(), statut: z.string() }).nullable(),
  montantEnJeu: decimal.nullable(),
  uniteMontant: z.string().nullable(),
  membre,
  dateCreation: champDate,
};
const compte = {
  operateur: z.string(),
  numero: z.string().openapi({
    description: 'Complet seulement pour exécuter un remboursement validé, masqué sinon.',
    example: '+243 •••• 412',
  }),
  nomTitulaire: z.string(),
};

export const schemaLitiges = z
  .object({ donnees: z.array(z.object(resume)), curseurSuivant: champIdentifiant.nullable() })
  .openapi('Litiges');

export const schemaLitige = z
  .object({
    ...resume,
    description: z.string(),
    origine: z.enum(ORIGINES_LITIGE),
    controles: z.record(z.enum(CONTROLES_LITIGE), z.boolean()),
    pieces: z.array(
      z.object({ idPieceLitige: champIdentifiant, description: z.string().nullable(), dateCreation: champDate }),
    ),
    comptes: z
      .array(z.object({ idCompteMobileMoney: champIdentifiant, ...compte }))
      .openapi({ description: 'Comptes Mobile Money du client, pour un remboursement.' }),
    remboursement: z
      .object({
        statut: z.enum(STATUTS_REMBOURSEMENT),
        montant: decimal,
        unite: z.string(),
        compte: z.object(compte).nullable(),
        adresse: z.string().nullable(),
        reseau: z.string().nullable(),
        fraisOperateurACharge: z.enum(PAYEURS_FRAIS),
        proposePar: membre,
        validePar: membre,
        idTransactionExterne: z.string().nullable(),
        motifRefus: z.string().nullable(),
        dateProposition: champDate,
        dateValidation: champDate.nullable(),
        dateExecution: champDate.nullable(),
      })
      .nullable()
      .openapi({ description: 'Dernière proposition.' }),
    decision: z.string().nullable().openapi({ description: 'Message destiné au client.' }),
    dateAssignation: champDate.nullable(),
    dateCloture: champDate.nullable(),
  })
  .openapi('Litige');

const montants = z.array(z.object({ unite: z.string(), montant: decimal }));
export const schemaResumeLitiges = z
  .object({
    ouverts: z.number().int(),
    aMoi: z.number().int(),
    aRembourser: montants.openapi({ description: 'Remboursements proposés ou validés, pas encore exécutés.' }),
    delaiMoyenHeures: z
      .number()
      .nullable()
      .openapi({ description: "De l'ouverture à la clôture, pour les litiges clos dans le mois." }),
    rembourses: z.object({ nombre: z.number().int(), montants }).openapi({ description: 'Exécutés dans le mois.' }),
  })
  .openapi('ResumeLitiges');

export const corpsAjustement = z
  .object({
    idUtilisateur: champIdentifiant,
    symbole: champUnite.openapi({ example: 'USDT' }),
    sens: z.enum(['credit', 'debit']),
    montant: champMontant,
    motif: z.enum(MOTIFS_AJUSTEMENT),
    commentaire: z.string().trim().min(3).max(255).optional(),
    referenceLiee: z
      .string()
      .regex(/^[A-Z]{1,3}-\d{4,15}$/)
      .optional()
      .openapi({ example: 'L-0230' }),
  })
  .refine(({ motif, commentaire }) => motif !== 'autre' || commentaire !== undefined, {
    path: ['commentaire'],
    message: 'Précisez le motif',
  })
  .openapi('NouvelAjustement');
export type NouvelAjustement = z.output<typeof corpsAjustement>;

export const parametresAjustement = z.object({ idAjustementSolde: champIdentifiant });
export const requeteAjustements = z.object({
  statut: z.enum(STATUTS_AJUSTEMENT).optional(),
  idUtilisateur: champIdentifiant.optional(),
  ...page,
});
export type FiltresAjustements = z.output<typeof requeteAjustements>;

const ajustement = z.object({
  idAjustementSolde: champIdentifiant,
  client,
  symbole: z.string(),
  sens: z.enum(['credit', 'debit']),
  montant: decimal,
  motif: z.enum(MOTIFS_AJUSTEMENT),
  commentaire: z.string().nullable(),
  referenceLiee: z.string().nullable(),
  statut: z.enum(STATUTS_AJUSTEMENT),
  demandeur: membre,
  approbateur: membre.openapi({ description: 'Membre qui a approuvé ou refusé.' }),
  dateDecision: champDate.nullable(),
  dateCreation: champDate,
});
export const schemaAjustement = ajustement.openapi('Ajustement');
export const schemaAjustements = z
  .object({ donnees: z.array(ajustement), curseurSuivant: champIdentifiant.nullable() })
  .openapi('Ajustements');
