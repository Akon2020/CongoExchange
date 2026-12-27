import { Sequelize, Transaction } from 'sequelize';
import type { Env } from '../config/env';

interface ConnexionMysql {
  query(sql: string, retour: (erreur: Error | null) => void): void;
}

/** Une valeur trop longue ou hors limites doit être refusée, jamais tronquée, quel que soit l'hébergeur. */
function imposerModeStrict(connexion: unknown): Promise<void> {
  return new Promise((resoudre, rejeter) => {
    (connexion as ConnexionMysql).query(
      "SET SESSION sql_mode = CONCAT_WS(',', NULLIF(@@SESSION.sql_mode, ''), 'STRICT_ALL_TABLES')",
      (erreur) => (erreur ? rejeter(erreur) : resoudre()),
    );
  });
}

export function creerConnexion(env: Env): Sequelize {
  return new Sequelize(env.BD_NOM, env.BD_UTILISATEUR, env.BD_MOT_DE_PASSE, {
    dialect: 'mysql',
    host: env.BD_HOTE,
    port: env.BD_PORT,
    timezone: '+00:00',
    logging: false,
    // Au niveau par défaut, une mise à jour qui ne trouve aucune ligne verrouille un intervalle : deux clients
    // qui s'inscrivent ensemble s'interbloquent. Les lignes à protéger sont verrouillées explicitement.
    isolationLevel: Transaction.ISOLATION_LEVELS.READ_COMMITTED,
    dialectOptions: { supportBigNumbers: true, bigNumberStrings: true },
    define: {
      freezeTableName: true,
      createdAt: 'dateCreation',
      updatedAt: 'dateModification',
    },
    hooks: { afterConnect: imposerModeStrict },
  });
}

export async function verifierConnexion(sequelize: Sequelize): Promise<void> {
  await sequelize.query('SELECT 1');
}
