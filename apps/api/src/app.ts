import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import type { Env } from './config/env';
import { genererDocument } from './documentation/openapi';
import type { Journal } from './lib/journal';
import { gestionnaireErreurs, routeIntrouvable } from './middlewares/erreurs';
import { journalRequetes } from './middlewares/journalRequetes';
import { limitation } from './middlewares/limitation';
import { requeteId } from './middlewares/requeteId';
import { creerModules, type Dependances } from './modules';

type ConfigurationApp = Pick<
  Env,
  'NODE_ENV' | 'CORS_ORIGINES' | 'PROXYS_DE_CONFIANCE' | 'LIMITE_REQUETES_PAR_MINUTE'
>;

export function creerApp(env: ConfigurationApp, journal: Journal, dependances: Dependances): Express {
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

  // Le contrat sera ouvert à l'équipe en production quand son authentification existera (phase 2).
  if (env.NODE_ENV !== 'production') {
    const document = genererDocument();
    app.get('/api/openapi.json', (_req, res) => {
      res.json(document);
    });
    app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(document));
  }

  for (const { prefixe, routeur } of creerModules(dependances)) app.use(prefixe, routeur);

  app.use(routeIntrouvable);
  app.use(gestionnaireErreurs(journal));
  return app;
}
