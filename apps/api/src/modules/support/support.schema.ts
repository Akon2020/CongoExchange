import { CANAUX_TICKET, CATEGORIES_TICKET, PRIORITES_TICKET, STATUTS_TICKET } from '../../db/models';
import { champDate, champIdentifiant } from '../../lib/champs';
import { z } from '../../lib/zod';

export const PIECES_PAR_MESSAGE = 3;

const reference = z.string().openapi({ example: 'T-1042' });
const contenu = z.string().trim().min(1).max(4000);
const fichiers = z
  .array(champIdentifiant)
  .max(PIECES_PAR_MESSAGE)
  .refine((ids) => new Set(ids).size === ids.length, "Chaque image ne se joint qu'une fois")
  .default([]);

export const parametresTicket = z.object({
  reference: z
    .string()
    .regex(/^T-\d{4,15}$/)
    .openapi({ example: 'T-1042' }),
});
export const parametresPiece = parametresTicket.extend({ idPieceJointe: champIdentifiant });

export const corpsTicket = z
  .object({
    categorie: z.enum(CATEGORIES_TICKET),
    sujet: z.string().trim().min(3).max(160).openapi({ example: 'Achat en vérification' }),
    operation: z
      .string()
      .regex(/^[A-Z0-9-]{3,20}$/)
      .optional()
      .openapi({ description: 'Opération concernée.', example: 'CE-48213' }),
    contenu,
    fichiers,
  })
  .openapi('NouvelleDemande');
export type NouveauTicket = z.output<typeof corpsTicket>;

export const corpsMessage = z.object({ contenu, fichiers }).openapi('MessageDemande');
export type NouveauMessage = z.output<typeof corpsMessage>;

export const corpsReponse = corpsMessage
  .extend({ estNoteInterne: z.boolean().default(false) })
  .openapi('ReponseEquipe', { description: "Une note interne n'est jamais montrée au client." });
export type Reponse = z.output<typeof corpsReponse>;

export const corpsPriseEnChargeTicket = z
  .object({ reprendre: z.boolean().default(false) })
  .openapi('PriseEnChargeDemande', { description: '`reprendre` : remplace le collègue déjà en charge.' });

const page = {
  curseur: champIdentifiant.optional(),
  limite: z.coerce.number().int().min(1).max(100).default(20),
};
export const requeteTickets = z.object(page);
export const requeteSupport = z.object({
  vue: z
    .enum(['ouverts', 'aMoi', 'resolus'])
    .default('ouverts')
    .openapi({ description: '`ouverts` et `aMoi` comprennent les demandes qui attendent le client.' }),
  recherche: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .optional()
    .openapi({ description: 'Référence, sujet, nom du client ou opération.' }),
  ...page,
});
export type FiltresSupport = z.output<typeof requeteSupport>;
export type PageTickets = z.output<typeof requeteTickets>;

const resume = {
  reference,
  sujet: z.string(),
  categorie: z.enum(CATEGORIES_TICKET),
  statut: z.enum(STATUTS_TICKET),
  operation: z.string().nullable().openapi({ example: 'CE-48213' }),
  dateDernierMessage: champDate,
  dateCreation: champDate,
};
const message = {
  idMessageTicket: champIdentifiant,
  contenu: z.string(),
  pieces: z.array(z.object({ idPieceJointe: champIdentifiant, typeMime: z.string() })),
  dateCreation: champDate,
};
const curseurSuivant = champIdentifiant.nullable();

export const schemaTickets = z.object({ donnees: z.array(z.object(resume)), curseurSuivant }).openapi('Demandes');

export const schemaTicket = z
  .object({
    ...resume,
    messages: z.array(
      z.object({
        ...message,
        auteur: z.enum(['client', 'equipe', 'systeme']).openapi({ description: "Le nom du membre n'est pas donné." }),
      }),
    ),
  })
  .openapi('Demande');

const membre = z.object({ idMembre: champIdentifiant, nom: z.string() }).nullable();
const resumeEquipe = {
  ...resume,
  client: z.object({ idUtilisateur: champIdentifiant, nom: z.string() }),
  priorite: z.enum(PRIORITES_TICKET),
  canal: z.enum(CANAUX_TICKET),
  membre: membre.openapi({ description: 'Membre en charge.' }),
};

export const schemaTicketsSupport = z
  .object({ donnees: z.array(z.object(resumeEquipe)), curseurSuivant })
  .openapi('DemandesSupport');

export const schemaTicketSupport = z
  .object({
    ...resumeEquipe,
    messages: z.array(
      z.object({
        ...message,
        auteur: z.enum(['client', 'membre', 'systeme']),
        membre,
        estNoteInterne: z.boolean(),
      }),
    ),
  })
  .openapi('DemandeSupport');

export const schemaResumeSupport = z
  .object({
    aTraiter: z.number().int().openapi({ description: "Demandes qui attendent une réponse de l'équipe." }),
    ouverts: z.number().int(),
    aMoi: z.number().int(),
  })
  .openapi('ResumeSupport');

export const schemaPieceEnvoyee = z
  .object({
    idFichier: champIdentifiant,
    typeMime: z.string(),
    tailleOctets: z.number().int(),
    dateSuppressionPrevue: champDate.openapi({ description: "Effacement si l'image n'est jointe à aucun message." }),
  })
  .openapi('PieceEnvoyee');

export const schemaReponsesTypes = z
  .object({
    donnees: z.array(
      z.object({
        idReponseType: champIdentifiant,
        titre: z.string(),
        contenu: z.string().openapi({ description: 'Variables possibles : {{prenom}} et {{reference}}.' }),
        categorie: z.string().nullable(),
      }),
    ),
  })
  .openapi('ReponsesTypes');
