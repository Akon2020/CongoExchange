import { chargerEnv } from '../config/env';

const env = chargerEnv();

// Réservé à sequelize-cli. Les instructions multiples servent aux fichiers SQL des migrations ;
// elles restent interdites dans la connexion de l'API.
const configuration = {
  username: env.BD_MIGRATION_UTILISATEUR ?? env.BD_UTILISATEUR,
  password: env.BD_MIGRATION_MOT_DE_PASSE ?? env.BD_MOT_DE_PASSE,
  database: env.BD_NOM,
  host: env.BD_HOTE,
  port: env.BD_PORT,
  dialect: 'mysql',
  timezone: '+00:00',
  logging: false,
  dialectOptions: { multipleStatements: true },
  migrationStorageTableName: 'migrationsSequelize',
  seederStorage: 'sequelize',
  seederStorageTableName: 'seedersSequelize',
};

export = { [env.NODE_ENV]: configuration };
