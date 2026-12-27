import { z } from '../lib/zod';

export const schemaErreur = z
  .object({
    erreur: z.object({
      code: z.string().openapi({ example: 'OPERATION_EXPIREE' }),
      message: z.string().openapi({ example: 'Le délai de paiement est dépassé.' }),
      details: z.record(z.string(), z.unknown()),
      idRequete: z.string().openapi({ example: 'req_8f2c41d09b7a6e53' }),
    }),
  })
  .openapi('Erreur');

export function reponseJson(description: string, schema: z.ZodType) {
  return { description, content: { 'application/json': { schema } } };
}
