import { champDate, champIdentifiant, champLangue, champMotif } from '../../lib/champs';
import { z } from '../../lib/zod';
import { SECTIONS } from './parametres';

const montant = z.string().openapi({ example: '10.5' });
const liste = <T extends z.ZodType>(ligne: T) => z.object({ donnees: z.array(ligne) });

// Routes publiques

const versionMobile = z.object({ numeroVersion: z.string(), notes: z.string().nullable() }).nullable();

export const schemaConfigurationPublique = z
  .object({
    parametres: z
      .record(z.string(), z.unknown())
      .openapi({ example: { 'codes.delaiRenvoiSecondes': 60, 'motDePasse.longueurMinimaleClient': 8 } }),
    versionsMobiles: z
      .object({ android: versionMobile, ios: versionMobile })
      .openapi({ description: 'Dernière version publiée sur chaque store.' }),
  })
  .openapi('ConfigurationPublique');

const champRegion = z.enum(['afriqueCentrale', 'afriqueOuest', 'afriqueNord', 'afriqueAustrale', 'afriqueEst']);
const champCodePays = z.string().openapi({ example: 'cd' });
const champCodeDevise = z.string().openapi({ example: 'CDF' });

const operateurPublic = z.object({
  code: z.string().openapi({ example: 'airtel' }),
  nom: z.string().openapi({ example: 'Airtel Money' }),
  couleurMarque: z.string().nullable().openapi({ example: '#E40000' }),
  montantMinimum: montant.nullable().openapi({ description: "Montant d'un paiement, en USD." }),
  montantMaximum: montant.nullable(),
});

export const schemaPays = liste(
  z.object({
    codeIso2: champCodePays,
    nom: z.string().openapi({ example: 'Congo (RDC)' }),
    indicatifTelephonique: z.string().openapi({ example: '+243' }),
    region: champRegion,
    codeDevise: champCodeDevise,
    inscriptionsOuvertes: z.boolean(),
    operateurs: z.array(operateurPublic),
  }),
).openapi('ListePays');

const devise = z.object({
  code: champCodeDevise,
  nom: z.string(),
  symbole: z.string().openapi({ example: 'FC' }),
  decimales: z.number().int(),
  unitesParUsd: montant
    .nullable()
    .openapi({ example: '2400', description: 'Unités pour 1 USD. null tant que le taux est inconnu.' }),
});
export const schemaDevises = liste(devise).openapi('ListeDevises');

const crypto = z.object({
  symbole: z.string().openapi({ example: 'USDT' }),
  nom: z.string(),
  decimales: z.number().int(),
  achatActif: z.boolean(),
  venteActive: z.boolean(),
  depotActif: z.boolean(),
  retraitActif: z.boolean(),
});
const reseau = z.object({
  code: z.string().openapi({ example: 'TRC20' }),
  nom: z.string(),
  confirmationsRequises: z.number().int(),
  depotMinimum: montant,
  fraisRetraitReseau: montant,
  estActif: z.boolean(),
});
export const schemaCryptos = liste(crypto.extend({ reseaux: z.array(reseau) })).openapi('ListeCryptos');

const niveau = z.object({
  niveau: z.number().int(),
  libelle: z.string(),
  conditions: z.string(),
  plafondAchatJourUsd: montant,
  plafondRetraitJourUsdt: montant.openapi({ description: '0 : retraits interdits.' }),
});
export const schemaNiveaux = liste(niveau).openapi('ListeNiveaux');

// Back-office

export const schemaParametres = liste(
  z.object({
    idParametre: champIdentifiant,
    cle: z.string(),
    valeur: z.unknown(),
    typeValeur: z.enum(['nombre', 'texte', 'booleen', 'duree', 'montant', 'pourcentage', 'json']),
    unite: z.string().nullable(),
    groupe: z.string(),
    section: z.enum(SECTIONS),
    libelle: z.string(),
    description: z.string().nullable(),
    estSensible: z.boolean().openapi({ description: "Exige l'approbation d'une autre personne." }),
    estPublic: z.boolean(),
    version: z.number().int(),
    dateEffet: champDate,
    modificateur: z.string().nullable(),
  }),
).openapi('Parametres');

export const schemaDevisesGestion = liste(
  devise.extend({
    idDevise: champIdentifiant,
    estActive: z.boolean(),
    dateEffet: champDate.nullable(),
    auteur: z.string().nullable(),
  }),
).openapi('DevisesGestion');

export const schemaPaysGestion = liste(
  z.object({
    idPays: champIdentifiant,
    codeIso2: champCodePays,
    nom: z.string(),
    indicatifTelephonique: z.string(),
    region: champRegion,
    codeDevise: champCodeDevise,
    estActif: z.boolean(),
    inscriptionsOuvertes: z.boolean(),
    operateurs: z.array(
      operateurPublic.extend({
        idOperateurPays: champIdentifiant,
        idOperateur: champIdentifiant,
        instructionsPaiement: z.string().nullable(),
        estActif: z.boolean(),
        ordreAffichage: z.number().int(),
        comptesMarchands: z
          .array(
            z.object({
              idCompteMarchand: champIdentifiant,
              numero: z.string(),
              nomTitulaire: z.string(),
              seuilAlerte: montant.nullable(),
              estActif: z.boolean(),
            }),
          )
          .nullable()
          .openapi({ description: 'null sans la permission `finance.reserves`.' }),
      }),
    ),
  }),
).openapi('PaysGestion');

export const schemaOperateurs = liste(
  z.object({
    idOperateur: champIdentifiant,
    code: z.string(),
    nom: z.string(),
    couleurMarque: z.string().nullable(),
  }),
).openapi('Operateurs');

export const schemaCryptosGestion = liste(
  crypto.extend({
    idCrypto: champIdentifiant,
    ordreAffichage: z.number().int(),
    identifiantCours: z.string().nullable(),
    reseaux: z.array(
      reseau.extend({
        idCryptoReseau: champIdentifiant,
        idReseau: champIdentifiant,
        adresseContrat: z.string().nullable(),
        adressesReserve: z
          .array(
            z.object({
              idAdresseReserve: champIdentifiant,
              adresse: z.string(),
              libelle: z.string(),
              estActive: z.boolean(),
              dateDerniereVerification: champDate.nullable(),
            }),
          )
          .nullable()
          .openapi({ description: 'null sans la permission `finance.reserves`.' }),
      }),
    ),
  }),
).openapi('CryptosGestion');

export const schemaReseaux = liste(
  z.object({
    idReseau: champIdentifiant,
    code: z.string(),
    nom: z.string(),
    urlExplorateur: z.string().nullable(),
  }),
).openapi('Reseaux');

export const schemaNiveauxGestion = liste(niveau.extend({ idNiveauVerification: champIdentifiant })).openapi(
  'NiveauxGestion',
);

export const parametresAdresse = z.object({ idAdresseReserve: champIdentifiant });

// Modifications

const champStatut = z.enum(['enAttente', 'approuvee', 'refusee', 'appliquee', 'annulee']);
const membre = z.object({ idMembre: champIdentifiant, nom: z.string() });

export const parametresModification = z.object({ idModification: champIdentifiant });
export const requeteModifications = z.object({
  statut: champStatut.optional(),
  curseur: champIdentifiant.optional(),
  limite: z.coerce.number().int().min(1).max(100).default(50),
});
export const corpsRefus = z.object({ motif: champMotif });

export const schemaModification = z
  .object({
    idModification: champIdentifiant,
    entite: z.string().openapi({ example: 'parametres' }),
    idEntite: champIdentifiant.nullable(),
    nature: z.enum(['modification', 'creation']),
    section: z.enum(SECTIONS),
    libelle: z.string(),
    parametre: z
      .object({ cle: z.string(), typeValeur: z.string(), unite: z.string().nullable() })
      .nullable()
      .openapi({ description: 'Présent si `entite` vaut `parametres`.' }),
    avant: z.record(z.string(), z.unknown()).openapi({ example: { valeur: '1000' } }),
    apres: z.record(z.string(), z.unknown()).openapi({ example: { valeur: '2000' } }),
    motif: z.string(),
    statut: champStatut,
    demandeur: membre,
    approbateur: membre.nullable(),
    motifRefus: z.string().nullable(),
    idModificationRestauree: champIdentifiant.nullable(),
    estRestaurable: z.boolean(),
    dateCreation: champDate,
    dateDecision: champDate.nullable(),
  })
  .openapi('Modification');

export const schemaModificationsCreees = liste(schemaModification).openapi('ModificationsCreees');
export const schemaModifications = z
  .object({ donnees: z.array(schemaModification), curseurSuivant: champIdentifiant.nullable() })
  .openapi('Modifications');

// Modèles de messages

export const parametresModele = z.object({ idModeleMessage: champIdentifiant });
export const corpsModele = z
  .object({ objet: z.string().trim().min(1).max(160).nullable(), contenu: z.string().trim().min(1).max(5000) })
  .openapi('TexteModele');
export const schemaModele = z
  .object({
    idModeleMessage: champIdentifiant,
    code: z.string(),
    canal: z.enum(['email', 'sms', 'push', 'application']),
    langue: champLangue,
    objet: z.string().nullable(),
    contenu: z.string(),
    variables: z.array(z.object({ nom: z.string(), exemple: z.string() })),
    dateModification: champDate,
  })
  .openapi('ModeleMessage');
export const schemaModeles = liste(schemaModele).openapi('ModelesMessages');
export const schemaEssai = z.object({ emailEnvoye: z.boolean() });
