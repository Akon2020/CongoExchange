import { champDate, champIdentifiant } from '../../lib/champs';
import { z } from '../../lib/zod';

const champDateRequete = z.iso.datetime().transform((valeur) => new Date(valeur));

export const requeteAudit = z.object({
  dateDebut: champDateRequete.optional().openapi({ type: 'string', format: 'date-time' }),
  dateFin: champDateRequete.optional().openapi({ type: 'string', format: 'date-time' }),
  idMembre: champIdentifiant.optional(),
  action: z.string().max(80).optional().openapi({ example: 'membre.connexion' }),
  curseur: champIdentifiant.optional(),
  limite: z.coerce.number().int().min(1).max(100).default(50),
});

export const parametresEvenement = z.object({ idEvenementAudit: champIdentifiant });

const auteur = z.object({ nom: z.string(), role: z.string().nullable() }).nullable();
const valeurs = z.record(z.string(), z.unknown()).nullable();

export const schemaEvenement = z
  .object({
    idEvenementAudit: champIdentifiant,
    dateAction: champDate,
    acteur: z.enum(['membre', 'client', 'systeme']),
    auteur,
    action: z.string(),
    entite: z.string(),
    idEntite: champIdentifiant.nullable(),
    valeurAvant: valeurs,
    valeurApres: valeurs,
    motif: z.string().nullable(),
    adresseIpMasquee: z.string().nullable().openapi({ example: '41.243.•••.12' }),
  })
  .openapi('EvenementAudit');

export const schemaJournal = z
  .object({ donnees: z.array(schemaEvenement), curseurSuivant: champIdentifiant.nullable() })
  .openapi('JournalAudit');

export const schemaDetailEvenement = schemaEvenement
  .extend({
    approbateur: auteur,
    appareil: z.string().nullable(),
    idRequete: z.string().nullable(),
    empreinte: z.string(),
    empreintePrecedente: z.string().nullable(),
  })
  .openapi('DetailEvenementAudit');

export const schemaVerification = z
  .object({
    estIntacte: z.boolean(),
    nombreVerifie: z.number().int(),
    idPremiereRupture: champIdentifiant.nullable(),
  })
  .openapi('VerificationAudit');
