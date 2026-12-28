import type { useTranslations } from 'next-intl';
import { analyserDecimal, formaterDecimal, normaliserDecimal } from '@/lib/format';
import type {
  CreationDemandee,
  CryptoGestion,
  DemandeModification,
  DeviseGestion,
  ModificationDemandee,
  Parametre,
  PaysGestion,
} from '@/lib/api/services';

export type Saisie = string | boolean;
type Entite = ModificationDemandee['entite'] | CreationDemandee['entite'];
type CleValidation = Parameters<ReturnType<typeof useTranslations<'validation'>>>[0];

interface FormatTexte {
  motif: RegExp;
  erreur: CleValidation;
  /** Les espaces ajoutés pour relire un numéro ne font pas partie de sa valeur. */
  sansEspaces?: boolean;
  majuscules?: boolean;
}

/** Contrôles de confort, identiques à ceux de l'API, qui reste seule juge. */
const FORMATS_TEXTE = {
  texte: { motif: /^.{1,120}$/, erreur: 'invalide' },
  texteLong: { motif: /^[^]{1,300}$/, erreur: 'troisCentsCaracteres' },
  email: { motif: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, erreur: 'email' },
  telephone: { motif: /^\+[1-9]\d{6,14}$/, erreur: 'telephoneInternational', sansEspaces: true },
  indicatif: { motif: /^\+[1-9]\d{0,3}$/, erreur: 'indicatif', sansEspaces: true },
  version: { motif: /^\d{1,4}\.\d{1,4}\.\d{1,4}$/, erreur: 'version' },
  numeroMarchand: { motif: /^\+?\d{4,19}$/, erreur: 'numeroMarchand', sansEspaces: true },
  adresse: { motif: /^[A-Za-z0-9]{20,128}$/, erreur: 'adresseCrypto', sansEspaces: true },
  symbole: { motif: /^[A-Z0-9]{2,10}$/, erreur: 'symbole', sansEspaces: true, majuscules: true },
  codeReseau: { motif: /^[A-Z0-9]{2,20}$/, erreur: 'symbole', sansEspaces: true, majuscules: true },
  identifiantCours: { motif: /^[a-z0-9-]{1,60}$/, erreur: 'invalide' },
  explorateur: { motif: /^https:\/\/\S*\{txid\}\S*$/, erreur: 'explorateur' },
  couleur: { motif: /^#[0-9A-Fa-f]{6}$/, erreur: 'invalide' },
  choix: { motif: /^.+$/, erreur: 'requis' },
} satisfies Record<string, FormatTexte>;

const DECIMALES = { montant: 2, taux: 6, pourcentage: 3 };

export type TypeSaisie =
  | keyof typeof FORMATS_TEXTE
  | keyof typeof DECIMALES
  | 'booleen'
  | 'entier'
  | 'dateHeure'
  | 'instructions';

export interface Forme {
  type: TypeSaisie;
  unite?: string | null;
  /** Nombre de décimales acceptées, si ce n'est pas celui du type. */
  decimales?: number;
  minimum?: number;
  maximum?: number;
  /** Une valeur vide est enregistrée : `null`, ou un texte vide selon le réglage. */
  vide?: null | '';
  options?: { valeur: string; libelle: string }[];
}

/** Une valeur modifiable : un paramètre, ou un champ d'une ligne d'un référentiel. */
export interface Reglage extends Forme {
  id: string;
  /** Ligne concernée : une seule demande peut attendre par ligne. */
  ligne: string;
  entite: Entite;
  idEntite: string;
  champ: string;
  cle?: string;
  libelle: string;
  description?: string | null;
  valeur: unknown;
  estSensible: boolean;
  permission: string;
}

const FORMES_PARAMETRES: Record<string, Forme> = {
  'assistance.email': { type: 'email' },
  'assistance.whatsapp': { type: 'telephone', vide: '' },
  'maintenance.message': { type: 'texteLong', vide: '' },
  'maintenance.debut': { type: 'dateHeure', vide: null },
  'maintenance.fin': { type: 'dateHeure', vide: null },
  'mobile.versionMinimale': { type: 'version' },
  'mobile.messageMiseAJour': { type: 'texteLong' },
  'affichage.langueDefaut': { type: 'choix' },
  'affichage.deviseDefaut': { type: 'choix' },
  'affichage.themeDefaut': { type: 'choix' },
  'motDePasse.longueurMinimaleClient': { type: 'entier', minimum: 8, maximum: 64 },
  'motDePasse.longueurMinimaleEquipe': { type: 'entier', minimum: 8, maximum: 64 },
};

type Description = Pick<Parametre, 'cle' | 'unite'> & { typeValeur: string };

export function formeParametre({ cle, typeValeur, unite }: Description): Forme {
  if (FORMES_PARAMETRES[cle]) return { unite, ...FORMES_PARAMETRES[cle] };
  if (typeValeur === 'montant') return { type: 'montant', decimales: 6, unite };
  if (typeValeur === 'booleen' || typeValeur === 'pourcentage') return { type: typeValeur, unite };
  return { type: typeValeur === 'nombre' || typeValeur === 'duree' ? 'entier' : 'texte', unite };
}

const USD = { type: 'montant', unite: 'USD' } as const;
const CRYPTO = { type: 'montant', decimales: 18 } as const;

/** Champs des référentiels. Leur libellé est dans les textes, sous `configuration.champs`. */
export const FORMES_CHAMPS = {
  unitesParUsd: { type: 'taux' },
  inscriptionsOuvertes: { type: 'booleen' },
  indicatifTelephonique: { type: 'indicatif' },
  montantMinimum: { ...USD, vide: null },
  montantMaximum: { ...USD, vide: null },
  instructionsPaiement: { type: 'instructions', vide: null },
  estActif: { type: 'booleen' },
  estActive: { type: 'booleen' },
  ordreAffichage: { type: 'entier', minimum: 0, maximum: 1000 },
  nomTitulaire: { type: 'texte' },
  seuilAlerte: { ...USD, vide: null },
  nom: { type: 'texte' },
  achatActif: { type: 'booleen' },
  venteActive: { type: 'booleen' },
  depotActif: { type: 'booleen' },
  retraitActif: { type: 'booleen' },
  adresseContrat: { type: 'adresse', vide: null },
  confirmationsRequises: { type: 'entier', maximum: 1000 },
  depotMinimum: CRYPTO,
  fraisRetraitReseau: CRYPTO,
  libelle: { type: 'texte' },
  plafondAchatJourUsd: USD,
  plafondRetraitJourUsdt: { ...CRYPTO, unite: 'USDT' },
  code: { type: 'texte' },
  couleurMarque: { type: 'couleur' },
  numero: { type: 'numeroMarchand' },
  symbole: { type: 'symbole' },
  decimales: { type: 'entier', minimum: 0, maximum: 18 },
  identifiantCours: { type: 'identifiantCours', vide: null },
  urlExplorateur: { type: 'explorateur', vide: null },
  adresse: { type: 'adresse' },
} satisfies Record<string, Forme>;

export type Champ = keyof typeof FORMES_CHAMPS;
export const estChamp = (nom: string): nom is Champ => Object.hasOwn(FORMES_CHAMPS, nom);

const FRAIS_LIMITES = 'configuration.fraisLimites';
const PAYS_RESEAUX = 'configuration.paysReseaux';
const MOYENS_PAIEMENT = 'finance.moyensPaiement';
const GENERAUX = 'configuration.generaux';

const PERMISSIONS_ENTITES: Record<Entite, string> = {
  parametres: GENERAUX,
  devises: FRAIS_LIMITES,
  niveauxVerification: FRAIS_LIMITES,
  pays: PAYS_RESEAUX,
  operateursMobileMoney: PAYS_RESEAUX,
  operateursPays: PAYS_RESEAUX,
  cryptomonnaies: PAYS_RESEAUX,
  reseaux: PAYS_RESEAUX,
  cryptoReseaux: PAYS_RESEAUX,
  comptesMarchands: MOYENS_PAIEMENT,
  adressesReserve: MOYENS_PAIEMENT,
};
export const permissionDe = (entite: Entite) => PERMISSIONS_ENTITES[entite];

export function reglageParametre(parametre: Parametre, options?: Forme['options']): Reglage {
  const { idParametre, cle, section, libelle, description, valeur, estSensible } = parametre;
  const ligne = `parametres:${idParametre}`;
  const permission = section === 'tauxFrais' || section === 'reglesLimites' ? FRAIS_LIMITES : GENERAUX;
  return {
    ...formeParametre(parametre),
    ...(options && { options }),
    ...{ id: ligne, ligne, entite: 'parametres', idEntite: idParametre, champ: 'valeur', cle },
    ...{ libelle, description, valeur, estSensible, permission },
  };
}

type Complement = Partial<Pick<Reglage, 'description' | 'unite' | 'options' | 'vide'>>;

/** Champ d'une ligne existante, ou d'une ligne à créer si `idEntite` est vide. */
export function reglageChamp(
  entite: Exclude<Entite, 'parametres'>,
  idEntite: string,
  champ: Champ,
  libelle: string,
  valeur: unknown,
  complement: Complement = {},
): Reglage {
  const ligne = `${entite}:${idEntite}`;
  return {
    ...FORMES_CHAMPS[champ],
    ...complement,
    ...{ id: `${ligne}:${champ}`, ligne, entite, idEntite, champ, libelle, valeur },
    ...{ estSensible: true, permission: permissionDe(entite) },
  };
}

export const uniteTaux = ({ code, symbole }: Pick<DeviseGestion, 'code' | 'symbole'>) =>
  // Le franc CFA a deux codes pour un même symbole.
  `${symbole === 'FCFA' ? code : symbole} / USD`;

const estDecimal = (type: TypeSaisie): type is keyof typeof DECIMALES => type in DECIMALES;
const decimalesAffichees = (type: TypeSaisie) => (type === 'montant' ? 2 : 0);

/** Date au format attendu par un champ `datetime-local`, à l'heure de l'ordinateur. */
function dateLocale(valeur: string): string {
  const date = new Date(valeur);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

/** Texte affiché dans le champ pour une valeur reçue de l'API. */
export function enSaisie({ type, valeur }: Pick<Reglage, 'type' | 'valeur'>, langue: string): Saisie {
  if (type === 'booleen') return valeur === true;
  if (typeof valeur === 'number') return formaterDecimal(String(valeur), langue);
  if (typeof valeur !== 'string' || valeur === '') return '';
  if (estDecimal(type)) return formaterDecimal(valeur, langue, decimalesAffichees(type));
  return type === 'dateHeure' ? dateLocale(valeur) : valeur;
}

type Analyse = { valeur: unknown; erreur?: undefined } | { erreur: CleValidation };
const VARIABLES_PAIEMENT = ['montant', 'numero_marchand'];
export const variablesDe = (texte: string) =>
  [...texte.matchAll(/\{\{([^{}]*)\}\}/g)].map((trouvee) => trouvee[1] ?? '');

function analyserNombre(forme: Forme, texte: string, langue: string): Analyse {
  const nombre = analyserDecimal(texte, langue);
  if (nombre === null) return { erreur: 'nombre' };
  const [entiers = '', fraction = ''] = nombre.split('.');
  if (estDecimal(forme.type)) {
    if (entiers.length > 12) return { erreur: 'nombre' };
    if (fraction.length > (forme.decimales ?? DECIMALES[forme.type])) return { erreur: 'decimales' };
    if (forme.type === 'pourcentage' && Number(nombre) > 100) return { erreur: 'pourcentage' };
    if (forme.type === 'taux' && nombre === '0') return { erreur: 'positif' };
    return { valeur: nombre };
  }
  const { minimum = 1, maximum = 100_000 } = forme;
  if (fraction) return { erreur: 'entier' };
  return Number(nombre) < minimum || Number(nombre) > maximum ? { erreur: 'horsLimites' } : { valeur: Number(nombre) };
}

/** Transforme une saisie en valeur pour l'API, ou donne la clé du message d'erreur. */
export function analyserSaisie(forme: Forme, saisie: Saisie, langue: string): Analyse {
  const { type, vide } = forme;
  if (typeof saisie === 'boolean') return { valeur: saisie };
  const texte = saisie.trim();
  if (texte === '') return vide === undefined ? { erreur: 'requis' } : { valeur: vide };
  if (estDecimal(type) || type === 'entier') return analyserNombre(forme, texte, langue);
  if (type === 'dateHeure') {
    const date = new Date(texte);
    return Number.isNaN(date.getTime()) ? { erreur: 'invalide' } : { valeur: date.toISOString() };
  }
  if (type === 'instructions') {
    if (/<[a-z!/]/i.test(texte)) return { erreur: 'html' };
    if (texte.length > 4000) return { erreur: 'invalide' };
    const connues = variablesDe(texte).every((nom) => VARIABLES_PAIEMENT.includes(nom));
    return connues ? { valeur: texte } : { erreur: 'variable' };
  }
  if (type === 'booleen') return { erreur: 'invalide' };
  const { motif, erreur, sansEspaces, majuscules }: FormatTexte = FORMATS_TEXTE[type];
  let valeur = sansEspaces ? texte.replace(/\s/g, '') : texte;
  if (majuscules) valeur = valeur.toUpperCase();
  return motif.test(valeur) ? { valeur } : { erreur };
}

const comparable = (type: TypeSaisie, valeur: unknown) =>
  estDecimal(type) && typeof valeur === 'string' ? normaliserDecimal(valeur) : valeur;

/** Vrai si la saisie change la valeur en place. Une saisie invalide compte comme un changement. */
export function estModifie(reglage: Reglage, saisie: Saisie, langue: string): boolean {
  if (saisie === enSaisie(reglage, langue)) return false;
  const analyse = analyserSaisie(reglage, saisie, langue);
  return analyse.erreur !== undefined || comparable(reglage.type, reglage.valeur) !== analyse.valeur;
}

export interface Entree {
  reglage: Reglage;
  saisie: Saisie;
}

const lireValeur = ({ reglage, saisie }: Entree, langue: string): unknown => {
  const analyse = analyserSaisie(reglage, saisie, langue);
  if (analyse.erreur !== undefined) throw new Error(`Saisie invalide : ${reglage.id}`);
  return analyse.valeur;
};

/** Regroupe les champs d'une même ligne dans une seule modification. */
export function composerModifications(entrees: Entree[], motif: string, langue: string): DemandeModification {
  const lignes = new Map<string, { entite: Entite; idEntite: string; valeurs: Record<string, unknown> }>();
  const modifications: unknown[] = [];
  for (const entree of entrees) {
    const { ligne, entite, idEntite, champ, cle } = entree.reglage;
    const valeur = lireValeur(entree, langue);
    if (cle) {
      modifications.push({ entite, cle, valeur });
      continue;
    }
    const existante = lignes.get(ligne) ?? { entite, idEntite, valeurs: {} };
    existante.valeurs[champ] = valeur;
    lignes.set(ligne, existante);
  }
  modifications.push(...lignes.values());
  return { motif, modifications: modifications as ModificationDemandee[], creations: [] };
}

interface Creation {
  entite: CreationDemandee['entite'];
  /** Valeurs connues d'avance, comme la ligne à laquelle la nouvelle se rattache. */
  valeurs: Record<string, unknown>;
  completer?: (saisies: Record<string, unknown>) => Record<string, unknown>;
}

export function composerCreation(
  { entite, valeurs, completer }: Creation,
  entrees: Entree[],
  motif: string,
  langue: string,
): DemandeModification {
  const saisies = Object.fromEntries(entrees.map((entree) => [entree.reglage.champ, lireValeur(entree, langue)]));
  const creation = { entite, valeurs: { ...valeurs, ...saisies, ...completer?.(saisies) } } as CreationDemandee;
  return { motif, modifications: [], creations: [creation] };
}

export type OperateurPays = PaysGestion['operateurs'][number];
export type ReseauCrypto = CryptoGestion['reseaux'][number];

/** Adresse de réserve en service, ou la dernière enregistrée. */
export const adresseCourante = ({ adressesReserve }: ReseauCrypto) =>
  adressesReserve?.find(({ estActive }) => estActive) ?? adressesReserve?.at(-1);
