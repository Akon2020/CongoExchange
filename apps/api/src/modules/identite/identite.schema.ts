import { FACES, STATUTS_VERIFICATION, TYPES_DOCUMENT, type Face, type TypeDocument } from '../../db/models';
import { champDate, champIdentifiant, champMotif } from '../../lib/champs';
import { z } from '../../lib/zod';

/** Images et contrôles exigés par type de document, et niveau que le document permet d'atteindre. */
export const EXIGENCES: Record<TypeDocument, { niveau: number; faces: readonly Face[]; controles: readonly Controle[] }> = {
  carteElecteur: piece(['recto', 'verso', 'selfie']),
  passeport: piece(['recto', 'selfie']),
  permisConduire: piece(['recto', 'verso', 'selfie']),
  justificatifDomicile: { niveau: 2, faces: ['justificatif'], controles: ['documentValide', 'nomIdentique'] },
};

export const CONTROLES = ['documentValide', 'nomIdentique', 'visageIdentique', 'clientMajeur'] as const;
export type Controle = (typeof CONTROLES)[number];

function piece(faces: readonly Face[]) {
  return { niveau: 1, faces, controles: ['documentValide', 'nomIdentique', 'visageIdentique', 'clientMajeur'] } as const;
}

export const ETATS_IDENTITE = ['nonVerifiee', 'enAttente', 'verifiee', 'refusee', 'documentDemande'] as const;
export type EtatIdentite = (typeof ETATS_IDENTITE)[number];

const champTypeDocument = z.enum(TYPES_DOCUMENT);
const champFace = z.enum(FACES);

export const parametresFace = z.object({ face: champFace });
export const parametresVerification = z.object({ idVerificationIdentite: champIdentifiant });
export const parametresImage = parametresVerification.extend({ face: champFace });

export const corpsDemandeIdentite = z
  .object({
    typeDocument: champTypeDocument,
    codePays: z
      .string()
      .toLowerCase()
      .regex(/^[a-z]{2}$/)
      .openapi({ type: 'string', example: 'cd', description: "Pays d'émission du document." }),
    dateNaissance: z.iso
      .date()
      .refine((date) => Date.parse(date) < Date.now(), 'Date passée attendue')
      .optional()
      .openapi({ example: '1995-04-18' }),
    fichiers: z
      .partialRecord(champFace, champIdentifiant)
      .openapi({ description: "Identifiant de l'image envoyée pour chaque face." }),
  })
  .superRefine(({ typeDocument, fichiers }, contexte) => {
    const { faces } = EXIGENCES[typeDocument];
    for (const face of FACES) {
      const estAttendue = faces.includes(face);
      if (estAttendue === (fichiers[face] !== undefined)) continue;
      const message = estAttendue ? 'Image obligatoire pour ce document' : 'Image inutile pour ce document';
      contexte.addIssue({ code: 'custom', path: ['fichiers', face], message });
    }
  })
  .openapi('DemandeIdentite', {
    description:
      "Carte d'électeur et permis : recto, verso, selfie. Passeport : recto, selfie. " +
      'Justificatif de domicile (niveau 2) : justificatif.',
  });
export type DemandeIdentite = z.output<typeof corpsDemandeIdentite>;

export const requeteVerifications = z.object({
  etat: z.enum(['aTraiter', 'traitees']).default('aTraiter'),
  idUtilisateur: champIdentifiant.optional(),
  curseur: champIdentifiant.optional(),
  limite: z.coerce.number().int().min(1).max(100).default(50),
});
export type FiltresVerifications = z.output<typeof requeteVerifications>;

const champControles = z.partialRecord(z.enum(CONTROLES), z.boolean());

export const corpsDecision = z
  .object({
    decision: z.enum(['valider', 'refuser', 'demanderDocument']),
    controles: champControles,
    motif: champMotif.optional().openapi({ description: 'Envoyé au client. Obligatoire, sauf pour valider.' }),
  })
  .superRefine(({ decision, motif }, contexte) => {
    if (decision === 'valider' || motif) return;
    contexte.addIssue({ code: 'custom', path: ['motif'], message: 'Motif obligatoire' });
  })
  .openapi('DecisionIdentite');
export type DecisionIdentite = z.output<typeof corpsDecision>;

export const schemaImageEnvoyee = z
  .object({
    idFichier: champIdentifiant,
    face: champFace,
    typeMime: z.string().openapi({ example: 'image/jpeg' }),
    tailleOctets: z.number().int(),
    dateSuppressionPrevue: champDate.openapi({ description: "L'image est effacée à cette date si aucune demande ne l'utilise." }),
  })
  .openapi('ImageIdentite');

const demande = z.object({
  typeDocument: champTypeDocument,
  niveauDemande: z.number().int(),
  statut: z.enum(STATUTS_VERIFICATION),
  motif: z.string().nullable(),
  dateSoumission: champDate,
  dateDecision: champDate.nullable(),
});

export const schemaIdentite = z
  .object({
    niveau: z.number().int().openapi({ description: 'Niveau atteint. Il fixe les plafonds (`/v1/niveaux`).' }),
    etat: z.enum(ETATS_IDENTITE),
    demande: demande.nullable().openapi({ description: 'Dernière demande envoyée.' }),
  })
  .openapi('Identite');

const verification = demande.extend({
  idVerificationIdentite: champIdentifiant,
  client: z.object({ idUtilisateur: champIdentifiant, prenom: z.string(), nom: z.string() }),
  pays: z
    .object({ codeIso2: z.string(), nom: z.string() })
    .openapi({ description: "Pays d'émission du document, ou à défaut pays du client." }),
  examinateur: z.string().nullable(),
});

export const schemaVerifications = z
  .object({ donnees: z.array(verification), curseurSuivant: champIdentifiant.nullable() })
  .openapi('VerificationsIdentite');

export const schemaResumeVerifications = z
  .object({
    enAttente: z.number().int(),
    delaiMoyenMinutes: z
      .number()
      .int()
      .nullable()
      .openapi({ description: 'Entre envoi et décision, sur les décisions des 30 derniers jours.' }),
    delaiCibleHeures: z.number().int(),
    valideesAujourdhui: z.number().int().openapi({ description: 'Depuis minuit UTC.' }),
    refuseesAujourdhui: z.number().int(),
  })
  .openapi('ResumeVerificationsIdentite');

export const schemaVerification = verification
  .extend({
    nomDeclare: z.string(),
    nomProfil: z.string(),
    dateNaissance: z.string().nullable(),
    faces: z.array(champFace).openapi({ description: 'Images à lire une par une.' }),
    controlesAttendus: z.array(z.enum(CONTROLES)),
    controles: champControles.nullable(),
  })
  .openapi('VerificationIdentite');
