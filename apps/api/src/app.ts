import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express, type RequestHandler } from 'express';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import type { Contexte } from './contexte';
import { genererDocument } from './documentation/openapi';
import { creerGardes } from './middlewares/authentification';
import { protectionCsrf } from './middlewares/csrf';
import { gestionnaireErreurs, routeIntrouvable } from './middlewares/erreurs';
import { journalRequetes } from './middlewares/journalRequetes';
import { limitation } from './middlewares/limitation';
import { requeteId } from './middlewares/requeteId';
import { creerModules } from './modules';

const sansCache: RequestHandler = (_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
};

export function creerApp(contexte: Contexte): Express {
  const { env, journal } = contexte;
  const app = express();
  app.set('trust proxy', env.PROXYS_DE_CONFIANCE);

  app.use(requeteId);
  app.use(journalRequetes(journal));
  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGINES,
      credentials: true,
      exposedHeaders: ['X-Request-Id', 'RateLimit', 'RateLimit-Policy'],
    }),
  );
  app.use(limitation(env.LIMITE_REQUETES_PAR_MINUTE));
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());
  app.use(protectionCsrf(env.CORS_ORIGINES));
  app.use('/v1', sansCache);

  // En production, le contrat est réservé à l'équipe connectée.
  const acces = env.NODE_ENV === 'production' ? [creerGardes(contexte).equipe] : [];
  const document = genererDocument();
  app.get('/api/openapi.json', ...acces, (_req, res) => {
    res.json(document);
  });
  app.use('/api/docs', ...acces, swaggerUi.serve, swaggerUi.setup(document));

  for (const { prefixe, routeur } of creerModules(contexte)) app.use(prefixe, routeur);

  app.use(routeIntrouvable);
  app.use(gestionnaireErreurs(journal));
  return app;
}
