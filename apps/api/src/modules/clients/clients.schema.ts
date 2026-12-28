import { champDate, champIdentifiant, champMotif } from '../../lib/champs';
import { z } from '../../lib/zod';
import { ETATS_IDENTITE } from '../identite/identite.schema';

export const requeteClients = z.object({
  etat: z
    .enum(['tous', 'verifies', 'enAttente', 'suspendus'])
    .default('tous')
    .openapi({ description: "`enAttente` : vérification d'identité à traiter." }),
  pays: z.string().toLowerCase().regex(/^[a-z]{2}$/).optional().openapi({ type: 'string', example: 'cd' }),
  recherche: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .optional()
    .openapi({ description: "Début du prénom, du nom, du nom complet ou de l'adresse email." }),
  curseur: champIdentifiant.optional(),
  limite: z.coerce.number().int().min(1).max(100).default(50),
});
export type FiltresClients = z.output<typeof requeteClients>;

export const parametresClient = z.object({ idUtilisateur: champIdentifiant });
export const corpsSuspension = z.object({ motif: champMotif }).openapi('MotifClient');
export const corpsNote = z.object({ contenu: z.string().trim().min(1).max(2000) }).openapi('NouvelleNote');
export const requetePage = z.object({
  curseur: champIdentifiant.optional(),
  limite: z.coerce.number().int().min(1).max(100).default(20),
});
export type Page = z.output<typeof requetePage>;

const decimal = z.string().openapi({ example: '684' });
const curseurSuivant = champIdentifiant.nullable();

const client = z.object({
  idUtilisateur: champIdentifiant,
  prenom: z.string(),
  nom: z.string(),
  emailMasque: z.string().openapi({ example: 'r•••••@exemple.com' }),
  pays: z.object({ codeIso2: z.string(), nom: z.string() }),
  etatIdentite: z.enum(ETATS_IDENTITE),
  statut: z.enum(['actif', 'suspendu', 'ferme']),
  volumeUsd: decimal.openapi({ description: 'Achats et ventes terminés, au cours de chaque opération.' }),
  nombreOrdres: z.number().int().openapi({ description: 'Achats et ventes, quel que soit leur statut.' }),
});

export const schemaClients = z
  .object({ donnees: z.array(client), total: z.number().int(), curseurSuivant })
  .openapi('Clients');

export const schemaClient = client
  .extend({
    telephoneMasque: z.string().nullable().openapi({ example: '+243 •••• 412' }),
    niveauVerification: z.number().int(),
    motifSuspension: z.string().nullable(),
    parrain: z.object({ idUtilisateur: champIdentifiant, nom: z.string() }).nullable(),
    dateInscription: champDate,
    dateDerniereConnexion: champDate.nullable(),
    gainsParrainage: z.object({ codeDevise: z.string(), montant: decimal }),
    soldes: z.array(z.object({ symbole: z.string(), disponible: decimal, enAttente: decimal })),
  })
  .openapi('Client');

export const schemaConnexions = z
  .object({
    donnees: z.array(
      z.object({
        idTentative: champIdentifiant,
        date: champDate,
        estReussie: z.boolean(),
        motifEchec: z.enum(['motDePasse', 'codeInvalide', 'compteBloque', 'compteSuspendu', 'ipBloquee']).nullable(),
        adresseIpMasquee: z.string().openapi({ example: '41.243.•••.12' }),
        nomAppareil: z.string().nullable(),
        ville: z.string().nullable(),
      }),
    ),
    curseurSuivant,
  })
  .openapi('ConnexionsClient');

export const schemaNotes = z
  .object({
    donnees: z.array(
      z.object({ idNoteInterne: champIdentifiant, auteur: z.string(), contenu: z.string(), dateCreation: champDate }),
    ),
    curseurSuivant,
  })
  .openapi('NotesClient');
