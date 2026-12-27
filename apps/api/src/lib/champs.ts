import { z } from './zod';

/** Champs communs aux formulaires et aux réponses. */
export const champEmail = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email().max(190))
  .openapi({ type: 'string', format: 'email', maxLength: 190, example: 'roland.r@exemple.com' });

// Un nom est repris dans les emails : ni lien ni balise.
export const champNom = (longueurMaximale: number) =>
  z
    .string()
    .trim()
    .min(1)
    .max(longueurMaximale)
    .regex(/^[\p{L}\p{M}][\p{L}\p{M} .'’-]*$/u, 'Lettres, espaces, apostrophes et tirets seulement');

/** Les règles de robustesse sont des paramètres : elles sont vérifiées par le service. */
export const champMotDePasse = z.string().min(1).max(1024).openapi({ format: 'password' });

export const champCodeEmail = z
  .string()
  .regex(/^\d{6}$/, 'Code à 6 chiffres attendu')
  .openapi({ example: '482916' });

export const champCodeTotp = z
  .string()
  .trim()
  .regex(/^(\d{6}|[A-Za-z0-9]{4}-?[A-Za-z0-9]{4})$/, 'Code à 6 chiffres ou code de secours attendu')
  .openapi({ example: '739104' });

export const champJeton = z.string().min(20).max(2048);
export const champLangue = z.enum(['fr', 'en']);
export const champDate = z.iso.datetime().openapi({ example: '2026-12-27T09:47:00.000Z' });
export const champIdentifiant = z
  .string()
  .regex(/^\d{1,20}$/)
  .openapi({ example: '12' });
