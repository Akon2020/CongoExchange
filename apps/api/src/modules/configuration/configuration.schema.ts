import { z } from '../../lib/zod';

export const schemaConfigurationPublique = z
  .object({
    parametres: z
      .record(z.string(), z.unknown())
      .openapi({ example: { 'codes.delaiRenvoiSecondes': 60, 'motDePasse.longueurMinimaleClient': 8 } }),
  })
  .openapi('ConfigurationPublique');

export const schemaPays = z
  .object({
    donnees: z.array(
      z.object({
        codeIso2: z.string().openapi({ example: 'cd' }),
        nom: z.string().openapi({ example: 'Congo (RDC)' }),
        indicatifTelephonique: z.string().openapi({ example: '+243' }),
        region: z.enum(['afriqueCentrale', 'afriqueOuest', 'afriqueNord', 'afriqueAustrale', 'afriqueEst']),
        inscriptionsOuvertes: z.boolean(),
      }),
    ),
  })
  .openapi('ListePays');
