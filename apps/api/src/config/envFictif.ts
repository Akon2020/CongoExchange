import { randomBytes } from 'node:crypto';
import { validerEnv, type Env } from './env';

/** Configuration sans secret réel, pour les outils et les tests qui n'ouvrent aucune connexion. */
export function creerEnvFictif(valeurs: Partial<Env> = {}): Env {
  const secret = () => randomBytes(32).toString('base64');
  const env = validerEnv({
    NODE_ENV: 'test',
    BD_HOTE: '127.0.0.1',
    BD_NOM: 'aucune',
    BD_UTILISATEUR: 'aucun',
    BD_MOT_DE_PASSE: '',
    CORS_ORIGINES: 'http://localhost:3000',
    JWT_SECRET_ACCES: secret(),
    JWT_SECRET_RAFRAICHISSEMENT: secret(),
    CLE_CHIFFREMENT: secret(),
    URL_WEB: 'http://localhost:3000',
    NIVEAU_JOURNAL: 'silent',
  });
  return { ...env, ...valeurs };
}
