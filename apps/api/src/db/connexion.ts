import { Sequelize, Transaction, type QueryOptions } from 'sequelize';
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

/**
 * Dans une requête écrite à la main, Sequelize écrit une date dans le fuseau du serveur, sans ses millisecondes.
 * La base est en UTC : hors UTC, un filtre par date serait décalé de plusieurs heures.
 */
function ecrireDatesEnUtc(sequelize: Sequelize): void {
  const executer = sequelize.query.bind(sequelize) as (sql: unknown, options?: QueryOptions) => Promise<unknown>;
  const enUtc = (valeur: unknown) => (valeur instanceof Date ? valeur.toISOString().slice(0, -1) : valeur);
  const convertir = (options: QueryOptions): QueryOptions => {
    const { replacements } = options;
    if (!replacements) return options;
    return {
      ...options,
      replacements: Array.isArray(replacements)
        ? replacements.map(enUtc)
        : Object.fromEntries(Object.entries(replacements).map(([cle, valeur]) => [cle, enUtc(valeur)])),
    };
  };
  sequelize.query = ((sql: unknown, options?: QueryOptions) =>
    executer(sql, options && convertir(options))) as Sequelize['query'];
}

export function creerConnexion(env: Env): Sequelize {
  const sequelize = new Sequelize(env.BD_NOM, env.BD_UTILISATEUR, env.BD_MOT_DE_PASSE, {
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
  ecrireDatesEnUtc(sequelize);
  return sequelize;
}

export async function verifierConnexion(sequelize: Sequelize): Promise<void> {
  await sequelize.query('SELECT 1');
}
