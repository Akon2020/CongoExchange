import { STATUTS_OPERATION } from '../../db/models';
import { champDate, champIdentifiant } from '../../lib/champs';
import { z } from '../../lib/zod';
import { CONTROLES } from './controles';
import { champIdTransaction, champTxid } from './creation.schema';
import { MOTIFS_REJET } from './motifs';

const nombre = z.number().int();
const decimal = z.string().openapi({ example: '50.5' });

/** « Aujourd'hui » dépend du fuseau de l'équipe : l'écran envoie le début de sa journée. */
const champDebutJour = z.iso
  .datetime()
  .transform((valeur) => new Date(valeur))
  .optional()
  .openapi({ type: 'string', format: 'date-time', description: 'Début de la journée affichée. Par défaut : minuit UTC.' });
export const requeteResume = z.object({ debutJour: champDebutJour });

const pagination = {
  recherche: z
    .string()
    .trim()
    .min(2)
    .max(128)
    .optional()
    .openapi({ description: 'Référence, nom ou email du client, TXID ou identifiant Mobile Money.' }),
  idUtilisateur: champIdentifiant.optional(),
  debutJour: champDebutJour,
  curseur: champIdentifiant.optional(),
  limite: z.coerce.number().int().min(1).max(100).default(20),
};

export const VUES_ORDRES = ['aTraiter', 'aMoi', 'enRetard', 'traites', 'tous'] as const;
export const requeteOrdres = z.object({
  vue: z.enum(VUES_ORDRES).default('aTraiter'),
  type: z.enum(['achat', 'vente']).optional(),
  operateur: z.string().max(40).optional().openapi({ example: 'airtel' }),
  ...pagination,
});
export const VUES_RETRAITS = ['aApprouver', 'aEnvoyer', 'traites', 'tous'] as const;
export const requeteRetraits = z.object({ vue: z.enum(VUES_RETRAITS).default('aApprouver'), ...pagination });
export const VUES_ENVOIS = ['tous', 'bloques'] as const;
export const requeteEnvois = z.object({ vue: z.enum(VUES_ENVOIS).default('tous'), ...pagination });

export interface FiltresSuivi {
  vue: (typeof VUES_ORDRES)[number] | (typeof VUES_RETRAITS)[number] | (typeof VUES_ENVOIS)[number];
  type?: 'achat' | 'vente';
  operateur?: string;
  recherche?: string;
  idUtilisateur?: string;
  debutJour?: Date;
  curseur?: string;
  limite: number;
}

const membre = z.object({ idMembre: champIdentifiant, nom: z.string().openapi({ example: 'Grâce M.' }) }).nullable();
const client = z.object({
  idUtilisateur: champIdentifiant,
  prenom: z.string(),
  nom: z.string(),
  estVerifie: z.boolean(),
});

const operation = z.object({
  reference: z.string().openapi({ example: 'CE-48213' }),
  statut: z.enum(STATUTS_OPERATION),
  symbole: z.string().openapi({ example: 'USDT' }),
  decimales: nombre,
  reseau: z.object({ code: z.string(), nom: z.string() }).nullable(),
  montantCrypto: decimal,
  montantFrais: decimal,
  uniteFrais: z.string(),
  montantTotal: decimal,
  client,
  dateCreation: champDate,
  dateArrivee: champDate.nullable().openapi({ description: "Arrivée dans la file de l'équipe." }),
  dateFin: champDate.nullable(),
  motifEchec: z.string().nullable(),
});
const etapes = z.array(
  z.object({
    statut: z.enum(STATUTS_OPERATION),
    auteur: z.enum(['client', 'membre', 'systeme']),
    membre: z.string().nullable(),
    commentaire: z.string().nullable(),
    date: champDate,
  }),
);
const synthese = z.object({
  dateInscription: champDate,
  ordresTermines: nombre,
  ordresAnnules: nombre,
  volumeUsd: decimal,
});
const detail = {
  coursApplique: decimal.nullable(),
  pourcentageFrais: decimal,
  adresse: z.string().nullable(),
  txid: z.string().nullable(),
  lienExplorateur: z.string().nullable(),
  synthese,
  etapes,
};
const page = <T extends z.ZodType>(ligne: T) =>
  z.object({ donnees: z.array(ligne), curseurSuivant: champIdentifiant.nullable() });

const ordre = operation.extend({
  type: z.enum(['achat', 'vente']),
  montantFiat: decimal.nullable(),
  codeDevise: z.string().nullable(),
  operateur: z.object({ code: z.string(), nom: z.string(), couleurMarque: z.string().nullable() }).nullable(),
  numeroMasque: z.string().nullable(),
  viaPortefeuille: z.boolean(),
  cryptosRecues: z.boolean().openapi({ description: 'Vente : les cryptos sont bloquées ou leur réception est contrôlée.' }),
  assigneA: membre,
});
export const schemaOrdres = page(ordre).openapi('Ordres');
export const schemaResumeOrdres = z
  .object({
    aTraiter: nombre,
    aMoi: nombre,
    enRetard: nombre,
    traites: nombre,
    delaiMoyenMinutes: nombre.nullable(),
    delaiMoyenVeilleMinutes: nombre.nullable(),
    delaiCibleMinutes: nombre,
  })
  .openapi('ResumeOrdres');
export const schemaOrdre = ordre
  .extend({
    ...detail,
    numero: z.string().nullable().openapi({ description: 'Numéro complet, seulement pour qui peut valider.' }),
    titulaire: z.string().nullable(),
    numeroMarchand: z.string().nullable(),
    idTransaction: z.string().nullable().openapi({ description: "Paiement déclaré d'un achat, ou effectué pour une vente." }),
    dateDeclaration: champDate.nullable(),
    preuvePresente: z.boolean(),
    confirmations: nombre.nullable(),
    confirmationsRequises: nombre.nullable(),
    controles: z.array(z.object({ code: z.enum(CONTROLES), libelle: z.string(), estValide: z.boolean() })),
    doublons: z
      .array(z.string())
      .openapi({ description: 'Autres ordres qui déclarent le même paiement ou la même transaction.' }),
  })
  .openapi('Ordre');

const retrait = operation.extend({
  adresse: z.string(),
  valeurUsd: decimal,
  montantEnvoye: decimal,
  exigeSuperAdmin: z.boolean(),
  validations: z.array(z.object({ idMembre: champIdentifiant, nom: z.string(), date: champDate })),
});
export const schemaRetraits = page(retrait).openapi('Retraits');
export const schemaResumeRetraits = z
  .object({ aApprouver: nombre, aEnvoyer: nombre, seuilSuperAdmin: decimal })
  .openapi('ResumeRetraits');
export const schemaRetrait = retrait
  .extend({ ...detail, adresse: z.string(), dateConfirmationCode: champDate.nullable() })
  .openapi('Retrait');

const envoi = operation.extend({ destinataire: client, estBloque: z.boolean() });
export const schemaEnvois = page(envoi).openapi('Envois');
export const schemaResumeEnvois = z
  .object({
    nombre,
    volumeUsd: decimal,
    fraisUsd: decimal,
    bloques: nombre,
    seuilControle: decimal,
  })
  .openapi('ResumeEnvois');
export const schemaEnvoi = envoi.extend({ ...detail, message: z.string().nullable() }).openapi('Envoi');

export const corpsPriseEnCharge = z
  .object({
    reprendre: z.boolean().default(false).openapi({ description: "Reprend un ordre assigné à quelqu'un d'autre." }),
  })
  .openapi('PriseEnCharge');
export const corpsControles = z
  .object({ controles: z.partialRecord(z.enum(CONTROLES), z.boolean()) })
  .openapi('ControlesOrdre');
const champMessage = z.string().trim().min(3).max(255);
export const corpsPrecision = z.object({ message: champMessage }).openapi('PrecisionDemandee');
export const corpsRejet = z
  .object({
    motif: z.enum(MOTIFS_REJET),
    message: champMessage.optional().openapi({ description: 'Message au client. Obligatoire pour un autre motif.' }),
  })
  .refine(({ motif, message }) => motif !== 'autre' || message !== undefined, {
    path: ['message'],
    message: 'Un message est nécessaire',
  })
  .openapi('RejetOperation');
export type Rejet = z.output<typeof corpsRejet>;
export const corpsValidationOrdre = z
  .object({
    idTransaction: champIdTransaction
      .optional()
      .openapi({ description: "Paiement reçu (achat), s'il n'a pas été déclaré, ou paiement effectué (vente)." }),
    txid: champTxid
      .optional()
      .openapi({ description: "Envoi des cryptos (achat vers une adresse externe), ou réception (vente)." }),
  })
  .openapi('ValidationOrdre');
export type ValidationOrdre = z.output<typeof corpsValidationOrdre>;
export const corpsDiffusion = z.object({ txid: champTxid }).openapi('DiffusionRetrait');
