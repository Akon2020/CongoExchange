import { z } from '../../lib/zod';

export const schemaEnVie = z.object({ statut: z.literal('enVie') }).openapi('SanteEnVie');

export const schemaPret = z
  .object({ statut: z.literal('pret'), baseDeDonnees: z.literal('disponible') })
  .openapi('SantePret');
