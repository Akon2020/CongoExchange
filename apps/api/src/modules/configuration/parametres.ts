import { estSuperieur } from '../../lib/argent';
import { champDate, champDecimal, champEmail, champLangue } from '../../lib/champs';
import { z } from '../../lib/zod';

const entier = z.number().int().min(1).max(100_000);
const longueurMotDePasse = z.number().int().min(8).max(64);
const montant = champDecimal(12, 6);
const pourcentage = champDecimal(3, 3).refine((valeur) => !estSuperieur(valeur, '100'), '100 % au maximum');
const texte = (longueurMaximale: number) => z.string().trim().min(1).max(longueurMaximale);

/**
 * Règle de saisie de chaque paramètre. Les valeurs viennent toujours de la base : une clé absente
 * d'ici ne peut être ni lue par le code ni modifiée.
 */
export const PARAMETRES = {
  'affichage.deviseDefaut': z.string().regex(/^[A-Z]{3}$/, 'Code de devise attendu (USD)'),
  'affichage.langueDefaut': champLangue,
  'affichage.themeDefaut': z.enum(['systeme', 'clair', 'sombre']),
  'assistance.email': champEmail,
  'assistance.horaires': texte(60),
  'assistance.whatsapp': z.union([
    z.literal(''),
    z.string().regex(/^\+[1-9]\d{6,14}$/, 'Format international attendu (+243970000000)'),
  ]),
  'codes.delaiRenvoiSecondes': entier,
  'codes.dureeValiditeMinutes': entier,
  'codes.envoisMaximumParHeure': entier,
  'codes.essaisMaximum': entier,
  'connexion.dureeBlocageMinutes': entier,
  'connexion.essaisMaximum': entier,
  'cours.dureeValiditeMinutes': entier,
  'envois.seuilControle': montant,
  'equipe.doubleAuthentificationObligatoire': z.boolean(),
  'exports.dureeValiditeJours': entier,
  'fichiers.tailleMaxKycMo': z.number().int().min(1).max(20),
  'frais.achat.pourcentage': pourcentage,
  'frais.conversion.pourcentage': pourcentage,
  'frais.envoi.pourcentage': pourcentage,
  'frais.retrait.minimum': montant,
  'frais.retrait.pourcentage': pourcentage,
  'frais.vente.pourcentage': pourcentage,
  'invitations.dureeValiditeHeures': entier,
  'kyc.delaiCibleHeures': entier,
  'limites.achat.maximum': montant,
  'limites.achat.minimum': montant,
  'limites.retrait.minimum': montant,
  'limites.vente.minimum': montant,
  'maintenance.active': z.boolean(),
  'maintenance.debut': champDate.nullable(),
  'maintenance.fin': champDate.nullable(),
  'maintenance.message': z.string().trim().max(300),
  'mobile.messageMiseAJour': texte(300),
  'mobile.miseAJourForcee': z.boolean(),
  'mobile.versionMinimale': z.string().regex(/^\d{1,4}\.\d{1,4}\.\d{1,4}$/, 'Version attendue (1.0.0)'),
  'motDePasse.lienValiditeMinutes': entier,
  'motDePasse.longueurMinimaleClient': longueurMotDePasse,
  'motDePasse.longueurMinimaleEquipe': longueurMotDePasse,
  'ordres.delaiCibleMinutes': entier,
  'ordres.delaiPaiementMinutes': entier,
  'ordres.validiteAdresseMinutes': entier,
  'parrainage.actif': z.boolean(),
  'parrainage.gainParInscription': montant,
  'parrainage.minimumRetrait': montant,
  'retraits.codeConfirmation': z.boolean(),
  'retraits.delaiAnnonce': texte(60),
  'retraits.identiteObligatoire': z.boolean(),
  'retraits.seuilSuperAdmin': montant,
  'sessions.dureeMaximaleJours': entier,
  'sessions.inactiviteClientMinutes': entier,
  'sessions.inactiviteEquipeMinutes': entier,
} as const;

export type Cle = keyof typeof PARAMETRES;
export type Valeur<C extends Cle> = z.output<(typeof PARAMETRES)[C]>;

export const estCle = (cle: string): cle is Cle => Object.hasOwn(PARAMETRES, cle);

export const SECTIONS = [
  'tauxFrais',
  'reglesLimites',
  'paysOperateurs',
  'cryptosReseaux',
  'moyensPaiement',
  'parrainage',
  'parametresGeneraux',
  'versions',
] as const;
export type Section = (typeof SECTIONS)[number];

const GENERAUX = { section: 'parametresGeneraux', permission: 'configuration.generaux' } as const;
const REGLES = { section: 'reglesLimites', permission: 'configuration.fraisLimites' } as const;

/** Écran et permission de chaque groupe de paramètres. */
export const GROUPES: Record<string, { section: Section; permission: string }> = {
  frais: { section: 'tauxFrais', permission: 'configuration.fraisLimites' },
  limites: REGLES,
  securite: REGLES,
  delais: REGLES,
  parrainage: { section: 'parrainage', permission: 'croissance.parrainage' },
  versions: { section: 'versions', permission: 'configuration.generaux' },
  sessions: GENERAUX,
  assistance: GENERAUX,
  maintenance: GENERAUX,
  affichage: GENERAUX,
  kyc: GENERAUX,
  donnees: GENERAUX,
  equipe: GENERAUX,
};

/** Renvoie la clé en cause si une valeur minimale dépasse sa valeur maximale. */
export function trouverIncoherence(valeurs: Map<string, unknown>): Cle | undefined {
  const lire = <C extends Cle>(cle: C) => PARAMETRES[cle].parse(valeurs.get(cle)) as Valeur<C>;
  if (estSuperieur(lire('limites.achat.minimum'), lire('limites.achat.maximum'))) return 'limites.achat.maximum';
  const [debut, fin] = [lire('maintenance.debut'), lire('maintenance.fin')];
  return debut && fin && Date.parse(debut) >= Date.parse(fin) ? 'maintenance.fin' : undefined;
}
