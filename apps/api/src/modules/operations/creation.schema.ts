import { champCodeEmail, champEmail, champIdentifiant } from '../../lib/champs';
import { z } from '../../lib/zod';
import { champSymbole } from '../cours/cours.schema';
import { champAttendu, champMontantCrypto, champMontantFiat, champReseau } from './cotations.schema';

export const enteteIdempotence = z.object({
  'Idempotency-Key': z
    .string()
    .regex(/^[\w-]{16,64}$/)
    .openapi({
      example: '0f8f3c5e-6a52-4b0e-9d1c-3f3f0a9d5b11',
      description: "Identifiant unique de la demande. Renvoyé à l'identique, il ne crée pas de seconde opération.",
    }),
});

export const champAdresse = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9:_-]{20,128}$/)
  .openapi({ example: 'TJRabPrwbZy45sbavfcjinPJC18kjpRTv8' });

const HEXADECIMAL = /^(0x)?[0-9a-f]{64}$/i;
/** Un identifiant hexadécimal est gardé en minuscules : la même transaction n'a qu'une écriture. */
export const champTxid = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9]{32,128}$/)
  .transform((txid) => (HEXADECIMAL.test(txid) ? txid.toLowerCase() : txid))
  .openapi({ type: 'string', description: 'Identifiant de la transaction sur la blockchain.' });

export const champIdTransaction = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9][A-Za-z0-9 ./_-]{3,59}$/)
  .transform((identifiant) => identifiant.toUpperCase())
  .openapi({ type: 'string', example: 'MP260603.0915.A41', description: "Identifiant donné par l'opérateur Mobile Money." });

export const corpsAchat = z
  .object({
    symbole: champSymbole,
    montantFiat: champMontantFiat.openapi({ description: 'Montant en USD, hors frais.' }),
    idCompteMobileMoney: champIdentifiant,
    adresseReception: champAdresse
      .optional()
      .openapi({ description: 'Adresse externe. Absente : les cryptos vont sur le portefeuille Congo Exchange.' }),
    reseau: champReseau.optional().openapi({ description: "Réseau de l'adresse externe." }),
    attendu: champAttendu,
  })
  .openapi('NouvelAchat');
export type DemandeAchat = z.output<typeof corpsAchat>;

export const corpsVente = z
  .object({
    symbole: champSymbole,
    montantCrypto: champMontantCrypto,
    idCompteMobileMoney: champIdentifiant.openapi({ description: 'Compte qui reçoit le paiement.' }),
    depuisPortefeuille: z
      .boolean()
      .openapi({ description: 'Vrai : les cryptos sont prises sur le portefeuille. Faux : le client les envoie.' }),
    reseau: champReseau.optional().openapi({ description: "Réseau de l'envoi, si les cryptos viennent de l'extérieur." }),
    attendu: champAttendu,
  })
  .openapi('NouvelleVente');
export type DemandeVente = z.output<typeof corpsVente>;

export const corpsConversion = z
  .object({
    symbole: champSymbole,
    symboleCible: champSymbole,
    montantCrypto: champMontantCrypto,
    attendu: champAttendu,
  })
  .openapi('NouvelleConversion');
export type DemandeConversion = z.output<typeof corpsConversion>;

export const corpsEnvoi = z
  .object({
    symbole: champSymbole,
    montantCrypto: champMontantCrypto.openapi({ description: 'Montant reçu par le destinataire, hors frais.' }),
    email: champEmail,
    message: z.string().trim().min(1).max(140).optional(),
    attendu: champAttendu,
  })
  .openapi('NouvelEnvoi');
export type DemandeEnvoi = z.output<typeof corpsEnvoi>;

export const corpsRetrait = z
  .object({
    symbole: champSymbole,
    montantCrypto: champMontantCrypto.openapi({ description: 'Montant débité, frais compris.' }),
    reseau: champReseau,
    adresse: champAdresse,
    attendu: champAttendu,
  })
  .openapi('NouveauRetrait');
export type DemandeRetrait = z.output<typeof corpsRetrait>;

export const corpsPaiement = z
  .object({
    idTransaction: champIdTransaction.optional(),
    txid: champTxid.optional(),
  })
  .openapi('PaiementDeclare', { description: "`idTransaction` pour un achat, `txid` pour une vente. Facultatifs." });
export type PaiementDeclare = z.output<typeof corpsPaiement>;

export const corpsCodeRetrait = z.object({ code: champCodeEmail });
export const corpsDestinataire = z.object({ email: champEmail });

export const schemaRenvoiCode = z
  .object({ secondesAvantRenvoi: z.number().int(), dateExpiration: z.iso.datetime() })
  .openapi('RenvoiCodeRetrait');

export const schemaDestinataire = z
  .object({
    nom: z.string().openapi({ example: 'Marie K.' }),
    email: z.string(),
    estVerifie: z.boolean().openapi({ description: 'Identité vérifiée.' }),
  })
  .openapi('Destinataire');
export const schemaDestinataires = z.object({ donnees: z.array(schemaDestinataire) }).openapi('Destinataires');
