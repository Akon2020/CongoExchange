import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { z } from '../lib/zod';

const texteObligatoire = z.string().trim().min(1);

const schemaEnv = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']),
    PORT: z.coerce.number().int().min(0).max(65_535).default(4000),
    BD_HOTE: texteObligatoire,
    BD_PORT: z.coerce.number().int().min(1).max(65_535).default(3306),
    BD_NOM: z.string().regex(/^\w+$/),
    BD_UTILISATEUR: texteObligatoire,
    BD_MOT_DE_PASSE: z.string(),
    BD_MIGRATION_UTILISATEUR: texteObligatoire.optional(),
    BD_MIGRATION_MOT_DE_PASSE: z.string().optional(),
    CORS_ORIGINES: z
      .string()
      .transform((valeur) => valeur.split(',').map((origine) => origine.trim()))
      .pipe(
        z
          .array(z.url().refine((origine) => URL.canParse(origine) && new URL(origine).origin === origine))
          .min(1),
      ),
    PROXYS_DE_CONFIANCE: z.coerce.number().int().min(0).default(0),
    LIMITE_REQUETES_PAR_MINUTE: z.coerce.number().int().min(1).default(300),
    NIVEAU_JOURNAL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
  })
  .refine((env) => env.NODE_ENV !== 'production' || env.BD_MOT_DE_PASSE !== '', {
    path: ['BD_MOT_DE_PASSE'],
    message: 'obligatoire en production',
  });

export type Env = z.infer<typeof schemaEnv>;

export class ErreurConfiguration extends Error {
  override name = 'ErreurConfiguration';
}

/** Valide les variables d'environnement. L'erreur cite les noms, jamais les valeurs. */
export function validerEnv(source: Record<string, string | undefined>): Env {
  const resultat = schemaEnv.safeParse(source);
  if (resultat.success) return resultat.data;

  const details = resultat.error.issues.map((probleme) => {
    const nom = String(probleme.path[0]);
    return `  ${nom} : ${source[nom] === undefined ? 'variable manquante' : probleme.message}`;
  });
  throw new ErreurConfiguration(`Configuration invalide :\n${details.join('\n')}`);
}

/** Charge .env (ou .env.test) s'il existe, sans remplacer les variables déjà définies. */
export function chargerEnv(): Env {
  const nomFichier = process.env.NODE_ENV === 'test' ? '.env.test' : '.env';
  const fichier = resolve(__dirname, '../..', nomFichier);
  if (existsSync(fichier)) process.loadEnvFile(fichier);
  return validerEnv(process.env);
}
