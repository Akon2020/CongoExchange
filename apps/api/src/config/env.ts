import { existsSync, readFileSync } from 'node:fs';
import { isAbsolute, resolve } from 'node:path';
import { parseEnv } from 'node:util';
import { z } from '../lib/zod';

const texteObligatoire = z.string().trim().min(1);

const listeOrigines = z
  .array(z.url().refine((origine) => URL.canParse(origine) && new URL(origine).origin === origine))
  .min(1);

const secret = z.string().min(32);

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
      .pipe(listeOrigines),
    PROXYS_DE_CONFIANCE: z.coerce.number().int().min(0).default(0),
    LIMITE_REQUETES_PAR_MINUTE: z.coerce.number().int().min(1).default(300),
    LIMITE_AUTHENTIFICATION_PAR_MINUTE: z.coerce.number().int().min(1).default(20),
    /** Signe les jetons d'accès. */
    JWT_SECRET_ACCES: secret,
    /** Dérive chaque jeton de rafraîchissement du précédent. */
    JWT_SECRET_RAFRAICHISSEMENT: secret,
    /** 32 octets en base64 : secrets TOTP, codes et jetons d'étape. */
    CLE_CHIFFREMENT: z
      .base64()
      .refine((valeur) => Buffer.from(valeur, 'base64').length === 32, '32 octets en base64 attendus')
      .transform((valeur) => Buffer.from(valeur, 'base64')),
    /** Adresse du site, pour les liens envoyés par email. */
    URL_WEB: z.url().transform((adresse) => adresse.replace(/\/+$/, '')),
    /** Domaine parent commun au web et à l'API. Absent en local : cookies limités à l'hôte. */
    COOKIES_DOMAINE: z
      .string()
      .regex(/^[a-z0-9-]+(\.[a-z0-9-]+)+$/)
      .optional(),
    SMTP_HOTE: texteObligatoire.optional(),
    SMTP_PORT: z.coerce.number().int().min(1).max(65_535).default(465),
    SMTP_UTILISATEUR: texteObligatoire.optional(),
    SMTP_MOT_DE_PASSE: z.string().optional(),
    SMTP_EXPEDITEUR: texteObligatoire.optional(),
    /** Source des cours des cryptos. Absent : aucun cours n'est relevé. */
    COURS_FOURNISSEUR: z.enum(['coingecko']).optional(),
    COURS_CLE_API: texteObligatoire.optional(),
    /** Notifications des téléphones par Expo Push. Éteintes par défaut. */
    EXPO_PUSH_ACTIF: z.stringbool().default(false),
    EXPO_PUSH_JETON: texteObligatoire.optional(),
    /** Dossier privé des fichiers chiffrés. Absent hors production : tmp/fichiers. */
    STOCKAGE_DOSSIER: texteObligatoire
      .refine((chemin) => !/(^|[\\/])(public_html|www)([\\/]|$)/.test(chemin), 'ne doit pas être servi par le web')
      .optional(),
    NIVEAU_JOURNAL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
  })
  .refine((env) => env.NODE_ENV !== 'production' || env.BD_MOT_DE_PASSE !== '', {
    path: ['BD_MOT_DE_PASSE'],
    message: 'obligatoire en production',
  })
  .refine((env) => env.JWT_SECRET_ACCES !== env.JWT_SECRET_RAFRAICHISSEMENT, {
    path: ['JWT_SECRET_RAFRAICHISSEMENT'],
    message: 'doit être différent de JWT_SECRET_ACCES',
  })
  .refine((env) => env.NODE_ENV !== 'production' || isAbsolute(env.STOCKAGE_DOSSIER ?? ''), {
    path: ['STOCKAGE_DOSSIER'],
    message: 'chemin complet obligatoire en production',
  })
  .superRefine((env, contexte) => {
    // Hors production et sans serveur SMTP, les emails sont écrits dans tmp/courriels.
    if (env.NODE_ENV !== 'production' && !env.SMTP_HOTE) return;
    for (const nom of ['SMTP_HOTE', 'SMTP_UTILISATEUR', 'SMTP_MOT_DE_PASSE', 'SMTP_EXPEDITEUR'] as const) {
      if (!env[nom]) contexte.addIssue({ code: 'custom', path: [nom], message: 'obligatoire' });
    }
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
  // process.loadEnvFile écrirait hors de l'environnement isolé de Jest.
  const lues = existsSync(fichier) ? parseEnv(readFileSync(fichier, 'utf8')) : {};
  for (const [nom, valeur] of Object.entries(lues)) process.env[nom] ??= valeur;
  return validerEnv(process.env);
}
