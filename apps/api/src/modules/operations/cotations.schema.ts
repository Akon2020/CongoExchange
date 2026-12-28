import { champDate, champDecimal } from '../../lib/champs';
import { z } from '../../lib/zod';
import { champSymbole } from '../cours/cours.schema';

export const TYPES_COTATION = ['achat', 'vente', 'conversion', 'envoi', 'retrait'] as const;

export const champMontantFiat = champDecimal(12, 2).openapi({ example: '50' });
export const champMontantCrypto = champDecimal(15, 18).openapi({ example: '30' });
export const champReseau = z
  .string()
  .toUpperCase()
  .pipe(z.string().regex(/^[A-Z0-9]{2,20}$/))
  .openapi({ type: 'string', example: 'TRC20' });

export const requeteCotation = z
  .object({
    type: z.enum(TYPES_COTATION),
    symbole: champSymbole,
    montant: champMontantCrypto.openapi({ description: 'En USD pour un achat, sinon dans la crypto choisie.' }),
    symboleCible: champSymbole.optional().openapi({ description: "Crypto à obtenir, pour une conversion." }),
    reseau: champReseau.optional().openapi({ description: 'Réseau, pour un retrait.' }),
  });
export type DemandeCotation = z.output<typeof requeteCotation>;

const decimal = z.string().openapi({ example: '52.5' });

/** Montants affichés au client et confirmés par lui. */
export const champAttendu = z
  .object({ montantTotal: champMontantCrypto, montantRecu: champMontantCrypto })
  .openapi({
    description:
      "Montants de la cotation confirmée par le client. S'ils ont changé, l'opération est refusée avec `COTATION_MODIFIEE`.",
  });
export type Attendu = z.output<typeof champAttendu>;

export const schemaCotation = z
  .object({
    type: z.enum(TYPES_COTATION),
    symbole: z.string(),
    symboleCible: z.string().nullable(),
    reseau: z.string().nullable(),
    montantCrypto: decimal,
    montantFiat: decimal.nullable(),
    coursApplique: decimal,
    dateCours: champDate,
    tauxConversion: decimal.nullable(),
    pourcentageFrais: decimal,
    montantFrais: decimal,
    uniteFrais: z.string().openapi({ example: 'USD' }),
    montantTotal: decimal.openapi({ description: 'Montant payé ou débité, frais compris.' }),
    uniteTotal: z.string().openapi({ example: 'USD' }),
    montantRecu: decimal.openapi({ description: 'Montant que le client ou le destinataire reçoit.' }),
    uniteRecue: z.string().openapi({ example: 'USDT' }),
  })
  .openapi('Cotation');
