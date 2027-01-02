import { ETATS_LIGNE_RELEVE, MOTIFS_LITIGE, STATUTS_RELEVE } from '../../db/models';
import { champDate, champIdentifiant } from '../../lib/champs';
import { z } from '../../lib/zod';

const HEURE_MS = 3_600_000;
/** Les fuseaux vont de 12 heures de retard à 14 heures d'avance sur UTC. */
const estDebutDeJournee = ({ dateJournee, debutJournee }: { dateJournee: string; debutJournee: string }) => {
  const avanceMs = Date.parse(`${dateJournee}T00:00:00Z`) - Date.parse(debutJournee);
  return avanceMs >= -12 * HEURE_MS && avanceMs <= 14 * HEURE_MS;
};

const champJournee = z.iso.date().openapi({ example: '2026-06-03' });

export const requeteImport = z.object({
  idCompteMarchand: champIdentifiant,
  dateJournee: champJournee,
  debutJournee: z.iso.datetime().openapi({
    description: "Premier instant de la journée, à l'heure locale du compte marchand.",
    example: '2026-06-02T23:00:00.000Z',
  }),
});
export const requeteImportVerifiee = requeteImport.refine(estDebutDeJournee, {
  path: ['debutJournee'],
  message: 'Cette heure ne correspond pas à la journée',
});
export type ImportReleve = z.output<typeof requeteImport>;

const page = {
  curseur: champIdentifiant.optional(),
  limite: z.coerce.number().int().min(1).max(100).default(50),
};
export const requeteReleves = z.object({
  idCompteMarchand: champIdentifiant.optional(),
  dateJournee: champJournee.optional(),
  statut: z.enum(STATUTS_RELEVE).optional(),
  ...page,
});
export type FiltresReleves = z.output<typeof requeteReleves>;
export const requeteLignes = z.object({ vue: z.enum(['ecarts', 'toutes']).default('ecarts'), ...page });
export type FiltresLignes = z.output<typeof requeteLignes>;

export const parametresReleve = z.object({ idReleve: champIdentifiant });
export const parametresLigne = parametresReleve.extend({ idLigneReleve: champIdentifiant });

export const corpsExplication = z
  .object({ commentaire: z.string().trim().min(3).max(255) })
  .openapi('ExplicationEcart');
export const corpsLitigeReleve = z
  .object({
    motif: z.enum(MOTIFS_LITIGE),
    description: z.string().trim().min(3).max(4000),
  })
  .openapi('LitigeReleve');
export type LitigeReleve = z.output<typeof corpsLitigeReleve>;

const montant = z.string().openapi({ example: '52.5' });
const membre = z.object({ idMembre: champIdentifiant, nom: z.string() }).nullable();

export const CAUSES_ECART = ['aucunOrdre', 'montantDifferent', 'absentDuReleve'] as const;

export const schemaReleve = z
  .object({
    idReleve: champIdentifiant,
    compte: z.object({
      idCompteMarchand: champIdentifiant,
      operateur: z.string(),
      pays: z.string(),
      numero: z.string(),
    }),
    dateJournee: champJournee,
    dateDebut: champDate,
    statut: z.enum(STATUTS_RELEVE),
    totalReleve: montant,
    nombreTransactions: z.number().int(),
    ordres: z
      .object({ nombre: z.number().int(), montant })
      .openapi({ description: 'Achats validés, retrouvés dans le relevé ou attendus ce jour.' }),
    rapproches: z.number().int(),
    ecarts: z.number().int().openapi({ description: 'Écarts sans explication : ils empêchent la clôture.' }),
    expliques: z.number().int(),
    importePar: membre,
    cloturePar: membre,
    dateImport: champDate,
    dateCloture: champDate.nullable(),
  })
  .openapi('Releve');
export const schemaReleves = z
  .object({ donnees: z.array(schemaReleve), curseurSuivant: champIdentifiant.nullable() })
  .openapi('Releves');

export const schemaLignesReleve = z
  .object({
    donnees: z.array(
      z.object({
        idLigneReleve: champIdentifiant,
        idTransaction: z.string().nullable().openapi({ description: 'Nul pour un ordre absent du relevé.' }),
        montant,
        numeroPayeur: z.string().nullable().openapi({ description: 'Masqué.', example: '+243 •••• 412' }),
        dateTransaction: champDate,
        ordre: z.object({ reference: z.string(), montant }).nullable(),
        etat: z.enum(ETATS_LIGNE_RELEVE),
        cause: z.enum(CAUSES_ECART).nullable().openapi({ description: 'Nulle pour une ligne rapprochée.' }),
        commentaire: z.string().nullable(),
        litige: z.string().nullable().openapi({ example: 'L-0231' }),
      }),
    ),
    curseurSuivant: champIdentifiant.nullable(),
  })
  .openapi('LignesReleve');

export const schemaResumeRapprochement = z
  .object({ ecarts: z.number().int(), relevesOuverts: z.number().int() })
  .openapi('ResumeRapprochement');
