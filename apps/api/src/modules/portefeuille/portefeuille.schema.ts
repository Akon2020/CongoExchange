import { champDate } from '../../lib/champs';
import { z } from '../../lib/zod';

export const champDevise = z.string().regex(/^[A-Z]{3}$/).openapi({ example: 'USD' });

export const requetePortefeuille = z.object({
  devise: champDevise.optional().openapi({ description: "Par défaut, la devise d'affichage du client." }),
});

const decimal = z.string().openapi({ example: '100.5' });

export const schemaPortefeuille = z
  .object({
    codeDevise: champDevise,
    valeurTotale: decimal.openapi({ description: 'Valeur estimée de tous les soldes, au dernier cours connu.' }),
    variation24h: decimal.openapi({ description: 'Part de la valeur due aux cours des dernières 24 heures.' }),
    estComplete: z.boolean().openapi({ description: "Faux si un solde n'a pas pu être estimé, faute de cours." }),
    equivalentLocal: z
      .object({ codeDevise: champDevise, valeurTotale: decimal })
      .nullable()
      .openapi({ description: "Même valeur dans la devise du pays. Vide si elle est déjà affichée ou n'a pas de taux." }),
    gainsParrainage: z.object({ codeDevise: champDevise, montant: decimal, nombreFilleuls: z.number().int() }),
    actifs: z.array(
      z.object({
        symbole: z.string().openapi({ example: 'USDT' }),
        nom: z.string(),
        decimales: z.number().int(),
        disponible: decimal,
        enAttente: decimal.openapi({ description: 'Bloqué par une opération en cours.' }),
        prixUsd: decimal.nullable(),
        dateCours: champDate.nullable(),
        valeur: decimal.nullable().openapi({ description: 'Dans la devise de la réponse.' }),
      }),
    ),
  })
  .openapi('Portefeuille');
