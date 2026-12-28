import { champDate } from '../../lib/champs';
import { z } from '../../lib/zod';
import { PERIODES, type Periode } from './marches.service';

const decimal = z.string().openapi({ example: '44822.5' });

export const champSymbole = z
  .string()
  .toUpperCase()
  .pipe(z.string().regex(/^[A-Z0-9]{2,10}$/))
  .openapi({ type: 'string', example: 'BTC' });

export const parametresMarche = z.object({ symbole: champSymbole });
export const requeteHistorique = z.object({
  periode: z.enum(Object.keys(PERIODES) as [Periode, ...Periode[]]).default('24h'),
});

const marche = z.object({
  symbole: z.string().openapi({ example: 'BTC' }),
  nom: z.string().openapi({ example: 'Bitcoin' }),
  decimales: z.number().int(),
  achatActif: z.boolean(),
  venteActive: z.boolean(),
  depotActif: z.boolean(),
  retraitActif: z.boolean(),
  prixUsd: decimal.nullable().openapi({ description: "Vide tant qu'aucun cours n'est connu." }),
  variation24h: z.string().nullable().openapi({ example: '-0.73', description: 'En pourcentage.' }),
  volume24hUsd: decimal.nullable(),
  dateCours: champDate.nullable(),
});

export const schemaMarches = z
  .object({
    donnees: z.array(
      marche.extend({
        courbe7j: z.array(decimal).openapi({ description: 'Prix sur 7 jours, du plus ancien au plus récent.' }),
      }),
    ),
  })
  .openapi('Marches');

export const schemaMarche = marche
  .extend({
    capitalisationUsd: decimal.nullable(),
    rangCapitalisation: z.number().int().nullable(),
    plusHaut24hUsd: decimal.nullable(),
    plusBas24hUsd: decimal.nullable(),
  })
  .openapi('Marche');

export const schemaHistorique = z
  .object({ donnees: z.array(z.object({ date: champDate, prixUsd: decimal })) })
  .openapi('HistoriqueCours');

export const schemaFavoris = z.object({ donnees: z.array(z.string().openapi({ example: 'BTC' })) }).openapi('Favoris');
