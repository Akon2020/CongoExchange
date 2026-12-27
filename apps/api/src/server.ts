import { creerApp } from './app';
import { chargerEnv, ErreurConfiguration, type Env } from './config/env';
import { creerConnexion, verifierConnexion } from './db/connexion';
import { creerJournal } from './lib/journal';

const DELAI_ARRET_MS = 10_000;

function demarrer(env: Env): void {
  const journal = creerJournal(env);
  const sequelize = creerConnexion(env);
  const app = creerApp(env, journal, { verifierBase: () => verifierConnexion(sequelize) });

  const serveur = app.listen(env.PORT, (erreur) => {
    if (erreur) {
      journal.fatal({ err: erreur }, "l'API n'a pas pu démarrer");
      process.exit(1);
    }
    journal.info({ port: env.PORT, environnement: env.NODE_ENV }, 'API démarrée');
  });

  const arreter = (signal: NodeJS.Signals) => {
    journal.info({ signal }, "arrêt de l'API");
    setTimeout(() => process.exit(1), DELAI_ARRET_MS).unref();
    serveur.close(() => {
      void sequelize.close().finally(() => process.exit(0));
    });
  };
  process.once('SIGTERM', arreter);
  process.once('SIGINT', arreter);
}

try {
  demarrer(chargerEnv());
} catch (erreur) {
  if (!(erreur instanceof ErreurConfiguration)) throw erreur;
  process.stderr.write(`${erreur.message}\n`);
  process.exitCode = 1;
}
