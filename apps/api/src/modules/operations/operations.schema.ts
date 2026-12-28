import { STATUTS_OPERATION as STATUTS, TYPES_OPERATION as TYPES } from '../../db/models';
import { champDate, champIdentifiant } from '../../lib/champs';
import { z } from '../../lib/zod';
import { champSymbole } from '../cours/cours.schema';


const champDateRequete = z.iso.datetime().transform((valeur) => new Date(valeur));

/** Valeurs séparées par des virgules. */
const liste = <T extends readonly [string, ...string[]]>(valeurs: T, example: string) =>
  z
    .string()
    .transform((texte) => texte.split(','))
    .pipe(z.array(z.enum(valeurs)).min(1))
    .optional()
    .openapi({ type: 'string', example, description: `Séparés par des virgules : ${valeurs.join(', ')}.` });

export const requeteOperations = z.object({
  type: liste(TYPES, 'achat,vente'),
  statut: liste(STATUTS, 'termine,confirme'),
  symbole: champSymbole.optional(),
  dateDebut: champDateRequete.optional().openapi({ type: 'string', format: 'date-time' }),
  dateFin: champDateRequete.optional().openapi({ type: 'string', format: 'date-time' }),
  recherche: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9-]{1,20}$/)
    .optional()
    .openapi({ example: 'CE-48213', description: "Début d'une référence, ou symbole d'une crypto." }),
  curseur: champIdentifiant.optional(),
  limite: z.coerce.number().int().min(1).max(100).default(20),
});
export type FiltresOperations = z.output<typeof requeteOperations>;

export const parametresOperation = z.object({
  reference: z.string().regex(/^[A-Z0-9-]{3,20}$/).openapi({ example: 'CE-48213' }),
});

const decimal = z.string().openapi({ example: '50.5' });

const operation = z.object({
  reference: z.string().openapi({ example: 'CE-48213' }),
  type: z.enum(TYPES),
  statut: z.enum(STATUTS),
  symbole: z.string().openapi({ example: 'USDT' }),
  decimales: z.number().int(),
  reseau: z.object({ code: z.string(), nom: z.string() }).nullable(),
  montantCrypto: decimal,
  montantFiat: decimal.nullable(),
  codeDevise: z.string().nullable(),
  cible: z
    .object({ symbole: z.string(), decimales: z.number().int(), montant: decimal })
    .nullable()
    .openapi({ description: "Crypto obtenue par une conversion." }),
  montantFrais: decimal,
  uniteFrais: z.string(),
  montantTotal: decimal,
  montantRecu: decimal.openapi({ description: 'Montant que reçoit le client, ou le destinataire de son envoi.' }),
  uniteRecue: z.string().openapi({ example: 'USDT' }),
  estRecu: z.boolean().openapi({ description: "Vrai pour un envoi reçu d'un autre client." }),
  tiers: z
    .string()
    .nullable()
    .openapi({ example: 'Airtel Money', description: "Opérateur Mobile Money, destinataire ou expéditeur d'un envoi." }),
  motifEchec: z.string().nullable(),
  dateCreation: champDate,
  dateExpiration: champDate.nullable(),
});

export const schemaOperations = z
  .object({
    donnees: z.array(operation),
    total: z.number().int().openapi({ description: "Nombre d'opérations qui correspondent aux filtres." }),
    curseurSuivant: champIdentifiant.nullable(),
  })
  .openapi('Operations');

export const schemaOperation = operation
  .extend({
    pourcentageFrais: decimal,
    coursApplique: decimal.nullable(),
    tauxConversion: decimal.nullable(),
    numeroMasque: z.string().nullable().openapi({ example: '+243 •••• 412' }),
    adresse: z
      .string()
      .nullable()
      .openapi({ description: "Adresse de réception d'un achat, d'envoi d'une vente, de dépôt ou de retrait." }),
    txid: z.string().nullable(),
    lienExplorateur: z.string().nullable(),
    confirmations: z.number().int().nullable(),
    confirmationsRequises: z.number().int().nullable(),
    message: z.string().nullable(),
    viaPortefeuille: z
      .boolean()
      .nullable()
      .openapi({ description: "Achat crédité sur le portefeuille Congo Exchange, ou vente prise sur ce portefeuille." }),
    paiement: z
      .object({
        numeroMarchand: z.string().openapi({ example: '+243990000210' }),
        titulaire: z.string(),
        instructions: z
          .string()
          .nullable()
          .openapi({ description: 'Texte avec les repères `{{montant}}` et `{{numero_marchand}}`.' }),
        idTransaction: z.string().nullable(),
        preuveEnvoyee: z.boolean(),
      })
      .nullable()
      .openapi({ description: "Où et comment payer un achat." }),
    dateFin: champDate.nullable(),
    etapes: z.array(
      z.object({
        statut: z.enum(STATUTS),
        auteur: z.enum(['client', 'membre', 'systeme']),
        commentaire: z.string().nullable(),
        date: champDate,
      }),
    ),
  })
  .openapi('Operation');
