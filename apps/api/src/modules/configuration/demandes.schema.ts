import { champDecimal, champIdentifiant, champMotif } from '../../lib/champs';
import { z } from '../../lib/zod';

const montantUsd = champDecimal(12, 2);
const montantCrypto = champDecimal(12, 18);
// Le type d'un nombre décimal est imposé au contrat : il faut y redire qu'une valeur vide est acceptée.
const montantUsdFacultatif = montantUsd.nullable().openapi({ type: ['string', 'null'] });
const texte = (longueurMaximale: number) => z.string().trim().min(1).max(longueurMaximale);
const code = z
  .string()
  .regex(/^[a-z][a-zA-Z0-9]{1,29}$/, 'Lettres et chiffres sans accent, première lettre minuscule');
const ordreAffichage = z.number().int().min(0).max(1000);
const adresseContrat = z
  .string()
  .regex(/^[A-Za-z0-9]{20,128}$/, 'Adresse de contrat invalide')
  .nullable();
const confirmationsRequises = z.number().int().min(1).max(1000);

const VARIABLES_PAIEMENT = ['montant', 'numero_marchand'];

export const variablesDe = (contenu: string): string[] =>
  [...contenu.matchAll(/\{\{([^{}]*)\}\}/g)].map((trouvee) => trouvee[1] ?? '');

/** Texte mis en forme en Markdown (gras, italique, liste, lien), jamais en HTML. */
const instructionsPaiement = z
  .string()
  .trim()
  .max(4000)
  .refine((contenu) => !/<[a-z!/]/i.test(contenu), 'Les balises HTML ne sont pas acceptées')
  .refine(
    (contenu) => variablesDe(contenu).every((variable) => VARIABLES_PAIEMENT.includes(variable)),
    'Variables acceptées : {{montant}} et {{numero_marchand}}',
  )
  .nullable();

/** Champs modifiables de chaque table. Les identifiants et les codes ne changent jamais. */
export const CHAMPS_MODIFIABLES = {
  devises: z.strictObject({
    unitesParUsd: champDecimal(12, 6).refine((taux) => taux !== '0', 'Le taux doit être supérieur à 0'),
  }),
  pays: z.strictObject({
    estActif: z.boolean(),
    inscriptionsOuvertes: z.boolean(),
    indicatifTelephonique: z.string().regex(/^\+[1-9]\d{0,3}$/, 'Indicatif attendu (+243)'),
  }),
  operateursPays: z.strictObject({
    montantMinimum: montantUsdFacultatif,
    montantMaximum: montantUsdFacultatif,
    instructionsPaiement,
    estActif: z.boolean(),
    ordreAffichage,
  }),
  comptesMarchands: z.strictObject({
    nomTitulaire: texte(120),
    seuilAlerte: montantUsdFacultatif,
    estActif: z.boolean(),
  }),
  cryptomonnaies: z.strictObject({
    nom: texte(60),
    achatActif: z.boolean(),
    venteActive: z.boolean(),
    depotActif: z.boolean(),
    retraitActif: z.boolean(),
    ordreAffichage,
  }),
  cryptoReseaux: z.strictObject({
    adresseContrat,
    confirmationsRequises,
    depotMinimum: montantCrypto,
    fraisRetraitReseau: montantCrypto,
    estActif: z.boolean(),
  }),
  adressesReserve: z.strictObject({ libelle: texte(80), estActive: z.boolean() }),
  niveauxVerification: z.strictObject({
    plafondAchatJourUsd: montantUsd,
    plafondRetraitJourUsdt: montantCrypto,
  }),
} as const;

/** Champs d'une nouvelle ligne. Ce qui ouvre un service aux clients est créé fermé. */
export const CHAMPS_CREATION = {
  operateursMobileMoney: z.strictObject({
    code,
    nom: texte(60),
    couleurMarque: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Couleur attendue (#E40000)'),
  }),
  operateursPays: z.strictObject({
    idPays: champIdentifiant,
    idOperateur: champIdentifiant,
    montantMinimum: montantUsdFacultatif.default(null),
    montantMaximum: montantUsdFacultatif.default(null),
    instructionsPaiement: instructionsPaiement.default(null),
    estActif: z.boolean().default(false),
  }),
  comptesMarchands: z.strictObject({
    idOperateurPays: champIdentifiant,
    numero: z.string().regex(/^\+?\d{4,19}$/, 'Numéro sans espaces attendu (+243990000210)'),
    nomTitulaire: texte(120),
    seuilAlerte: montantUsdFacultatif.default(null),
    estActif: z.boolean().default(true),
  }),
  cryptomonnaies: z.strictObject({
    symbole: z.string().regex(/^[A-Z0-9]{2,10}$/, 'Symbole en majuscules attendu (USDT)'),
    nom: texte(60),
    decimales: z.number().int().min(0).max(18),
    identifiantCours: z
      .string()
      .regex(/^[a-z0-9-]{1,60}$/, 'Identifiant du fournisseur de cours attendu (bitcoin)')
      .nullable()
      .default(null),
  }),
  reseaux: z.strictObject({
    code: z.string().regex(/^[A-Z0-9]{2,20}$/, 'Code en majuscules attendu (TRC20)'),
    nom: texte(60),
    urlExplorateur: z
      .string()
      .max(255)
      .regex(/^https:\/\/\S+$/, 'Adresse https attendue')
      .refine((url) => url.includes('{txid}'), "L'adresse doit contenir {txid}")
      .nullable()
      .default(null),
  }),
  cryptoReseaux: z.strictObject({
    idCrypto: champIdentifiant,
    idReseau: champIdentifiant,
    adresseContrat: adresseContrat.default(null),
    confirmationsRequises,
    depotMinimum: montantCrypto,
    fraisRetraitReseau: montantCrypto,
  }),
  adressesReserve: z.strictObject({
    idCryptoReseau: champIdentifiant,
    adresse: z.string().trim().min(20).max(128),
    libelle: texte(80),
  }),
} as const;

export type EntiteModifiable = keyof typeof CHAMPS_MODIFIABLES;
export type EntiteCreable = keyof typeof CHAMPS_CREATION;
export type EntiteReferentiel = EntiteModifiable | EntiteCreable;

const nonVide = (valeurs: object) => Object.values(valeurs).some((valeur) => valeur !== undefined);

function modificationDe<E extends EntiteModifiable, S extends z.core.$ZodShape>(
  entite: E,
  champs: z.ZodObject<S, z.core.$strict>,
) {
  const valeurs = champs.partial().refine(nonVide, 'Indiquez au moins une valeur');
  return z.object({ entite: z.literal(entite), idEntite: champIdentifiant, valeurs });
}
function creationDe<E extends EntiteCreable, S extends z.core.$ZodShape>(
  entite: E,
  valeurs: z.ZodObject<S, z.core.$strict>,
) {
  return z.object({ entite: z.literal(entite), valeurs });
}

const modification = z.discriminatedUnion('entite', [
  z.object({
    entite: z.literal('parametres'),
    cle: z.string().max(80).openapi({ example: 'frais.achat.pourcentage' }),
    valeur: z.unknown().openapi({ description: 'Valeur du même type que la valeur actuelle.' }),
  }),
  modificationDe('devises', CHAMPS_MODIFIABLES.devises),
  modificationDe('pays', CHAMPS_MODIFIABLES.pays),
  modificationDe('operateursPays', CHAMPS_MODIFIABLES.operateursPays),
  modificationDe('comptesMarchands', CHAMPS_MODIFIABLES.comptesMarchands),
  modificationDe('cryptomonnaies', CHAMPS_MODIFIABLES.cryptomonnaies),
  modificationDe('cryptoReseaux', CHAMPS_MODIFIABLES.cryptoReseaux),
  modificationDe('adressesReserve', CHAMPS_MODIFIABLES.adressesReserve),
  modificationDe('niveauxVerification', CHAMPS_MODIFIABLES.niveauxVerification),
]);

const creation = z.discriminatedUnion('entite', [
  creationDe('operateursMobileMoney', CHAMPS_CREATION.operateursMobileMoney),
  creationDe('operateursPays', CHAMPS_CREATION.operateursPays),
  creationDe('comptesMarchands', CHAMPS_CREATION.comptesMarchands),
  creationDe('cryptomonnaies', CHAMPS_CREATION.cryptomonnaies),
  creationDe('reseaux', CHAMPS_CREATION.reseaux),
  creationDe('cryptoReseaux', CHAMPS_CREATION.cryptoReseaux),
  creationDe('adressesReserve', CHAMPS_CREATION.adressesReserve),
]);

export const corpsDemande = z
  .object({
    motif: champMotif,
    modifications: z.array(modification).max(50).default([]),
    creations: z.array(creation).max(50).default([]),
  })
  .refine(
    ({ modifications, creations }) => modifications.length + creations.length > 0,
    'Indiquez au moins une modification',
  )
  .openapi('DemandeModification');

export type Demande = z.output<typeof corpsDemande>;
export type DemandeModification = z.output<typeof modification>;
