import { champCodeEmail, champIdentifiant } from '../../lib/champs';
import { z } from '../../lib/zod';

const saisie = {
  operateur: z
    .string()
    .regex(/^[A-Za-z0-9]{2,40}$/)
    .openapi({ example: 'airtel', description: "Code de l'opérateur, voir GET /v1/pays." }),
  numero: z.string().trim().min(4).max(30).openapi({ example: '0970 000 412' }),
};
export const corpsCodeNumero = z.object(saisie);
export const corpsCompteMobileMoney = z.object({ ...saisie, code: champCodeEmail });
export const parametresCompteMobileMoney = z.object({ idCompteMobileMoney: champIdentifiant });

export const schemaCodeNumero = z
  .object({
    numero: z.string().openapi({ example: '+243970000412', description: 'Numéro au format international.' }),
    secondesAvantRenvoi: z.number().int(),
  })
  .openapi('CodeNumeroMobileMoney');

export const schemaComptesMobileMoney = z
  .object({
    donnees: z.array(
      z.object({
        idCompteMobileMoney: champIdentifiant,
        operateur: z.object({ code: z.string(), nom: z.string(), couleurMarque: z.string().nullable() }),
        numeroMasque: z.string().openapi({ example: '+243 •••• 412' }),
        nomTitulaire: z.string(),
        estParDefaut: z.boolean(),
        estVerifie: z.boolean().openapi({ description: 'Numéro vérifié par SMS.' }),
        estDisponible: z.boolean().openapi({ description: "Faux si l'opérateur est fermé pour le moment." }),
      }),
    ),
  })
  .openapi('ComptesMobileMoney');
