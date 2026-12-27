import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { QueryTypes, Sequelize, type QueryInterface } from 'sequelize';
import { chargerEnv } from '../../src/config/env';

interface Migration {
  up: (queryInterface: QueryInterface) => Promise<void>;
  down: (queryInterface: QueryInterface) => Promise<void>;
}

type Ligne = Record<string, unknown>;

const REFERENCE = resolve(__dirname, '../../../../docs/base-de-donnees/congo-exchange-base-de-donnees.sql');

const env = chargerEnv();
if (!env.BD_NOM.includes('test')) {
  throw new Error('BD_NOM doit contenir « test » : ces tests suppriment et recréent des bases.');
}
const baseMigree = `${env.BD_NOM}_migree`;
const baseReference = `${env.BD_NOM}_reference`;

const connecter = (base: string) =>
  new Sequelize(base, env.BD_UTILISATEUR, env.BD_MOT_DE_PASSE, {
    dialect: 'mysql',
    host: env.BD_HOTE,
    port: env.BD_PORT,
    timezone: '+00:00',
    logging: false,
    dialectOptions: { multipleStatements: true },
  });

async function charger(dossier: 'migrations' | 'seeders'): Promise<Migration[]> {
  const chemin = join(__dirname, '../../src/db', dossier);
  const fichiers = readdirSync(chemin).filter((nom) => nom.endsWith('.ts')).sort();
  return Promise.all(fichiers.map((nom) => import(join(chemin, nom)) as Promise<Migration>));
}

const lire = (sequelize: Sequelize, sql: string) =>
  sequelize.query<Ligne>(sql, { type: QueryTypes.SELECT });

/** Décrit toute la structure d'une base, sans son nom ni ses compteurs. */
async function decrire(sequelize: Sequelize): Promise<Record<string, string[]>> {
  const requetes = {
    tables: `SELECT TABLE_NAME, TABLE_TYPE, ENGINE, TABLE_COLLATION, TABLE_COMMENT
      FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE()`,
    colonnes: `SELECT TABLE_NAME, ORDINAL_POSITION, COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE, COLUMN_DEFAULT,
      EXTRA, COLLATION_NAME, COLUMN_COMMENT, GENERATION_EXPRESSION
      FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE()`,
    index: `SELECT TABLE_NAME, INDEX_NAME, SEQ_IN_INDEX, COLUMN_NAME, NON_UNIQUE, SUB_PART, INDEX_TYPE
      FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE()`,
    clesEtrangeres: `SELECT k.TABLE_NAME, k.CONSTRAINT_NAME, k.ORDINAL_POSITION, k.COLUMN_NAME,
      k.REFERENCED_TABLE_NAME, k.REFERENCED_COLUMN_NAME, r.DELETE_RULE, r.UPDATE_RULE
      FROM information_schema.KEY_COLUMN_USAGE k
      JOIN information_schema.REFERENTIAL_CONSTRAINTS r
        ON r.CONSTRAINT_SCHEMA = k.CONSTRAINT_SCHEMA AND r.CONSTRAINT_NAME = k.CONSTRAINT_NAME
      WHERE k.TABLE_SCHEMA = DATABASE()`,
    controles: `SELECT CONSTRAINT_NAME, CHECK_CLAUSE
      FROM information_schema.CHECK_CONSTRAINTS WHERE CONSTRAINT_SCHEMA = DATABASE()`,
    declencheurs: `SELECT TRIGGER_NAME, EVENT_OBJECT_TABLE, ACTION_TIMING, EVENT_MANIPULATION, ACTION_STATEMENT
      FROM information_schema.TRIGGERS WHERE TRIGGER_SCHEMA = DATABASE()`,
    vues: `SELECT TABLE_NAME, REPLACE(VIEW_DEFINITION, DATABASE(), 'base') AS definition
      FROM information_schema.VIEWS WHERE TABLE_SCHEMA = DATABASE()`,
  };
  const structure: Record<string, string[]> = {};
  for (const [nom, sql] of Object.entries(requetes)) {
    structure[nom] = (await lire(sequelize, sql)).map((ligne) => JSON.stringify(ligne)).sort();
  }
  return structure;
}

/** Lit toutes les lignes de toutes les tables, sans les dates posées à l'insertion. */
async function lireDonnees(sequelize: Sequelize): Promise<Record<string, Ligne[]>> {
  const tables = await lire(
    sequelize,
    `SELECT TABLE_NAME AS nom FROM information_schema.TABLES
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE = 'BASE TABLE'`,
  );
  const donnees: Record<string, Ligne[]> = {};
  for (const { nom } of tables) {
    const lignes = await lire(sequelize, `SELECT * FROM \`${String(nom)}\` ORDER BY 1, 2`);
    for (const ligne of lignes) {
      delete ligne.dateCreation;
      delete ligne.dateModification;
      if (nom === 'parametres') delete ligne.dateEffet;
    }
    if (lignes.length > 0) donnees[String(nom)] = lignes;
  }
  return donnees;
}

describe('migrations et données de référence', () => {
  const admin = connecter('');
  const migree = connecter(baseMigree);
  const reference = connecter(baseReference);

  beforeAll(async () => {
    for (const base of [baseMigree, baseReference]) {
      await admin.query(
        `DROP DATABASE IF EXISTS \`${base}\`;
         CREATE DATABASE \`${base}\` DEFAULT CHARACTER SET utf8mb4 DEFAULT COLLATE utf8mb4_unicode_ci;`,
      );
    }
    const sql = readFileSync(REFERENCE, 'utf8')
      .replace(/^CREATE DATABASE[\s\S]*?;$/m, '')
      .replace(/^USE .*;$/m, '')
      .replace(/^DELIMITER.*$/gm, '')
      .replace(/^END\$\$$/gm, 'END;');

    const appliquer = async () => {
      for (const { up } of [...(await charger('migrations')), ...(await charger('seeders'))]) {
        await up(migree.getQueryInterface());
      }
    };
    await Promise.all([reference.query(sql), appliquer()]);
  }, 120_000);

  afterAll(async () => {
    await admin.query(
      `DROP DATABASE IF EXISTS \`${baseMigree}\`; DROP DATABASE IF EXISTS \`${baseReference}\`;`,
    );
    await Promise.all([admin.close(), migree.close(), reference.close()]);
  });

  it('produit une structure identique au SQL de référence', async () => {
    const attendue = await decrire(reference);
    expect(attendue.declencheurs).toHaveLength(6);
    expect(attendue.vues).toHaveLength(2);
    expect(await decrire(migree)).toEqual(attendue);
  });

  it('insère les mêmes données que le SQL de référence', async () => {
    const attendues = await lireDonnees(reference);
    expect(attendues.pays).toHaveLength(17);
    expect(await lireDonnees(migree)).toEqual(attendues);
  });

  it.each([
    ['evenementsAudit', 'acteur, action, entite, empreinte', "'systeme', 'essai', 'parametres', 'x'", 'action'],
    ['transactionsRegistre', 'libelle', "'essai'", 'libelle'],
    ['ecrituresRegistre', 'idTransactionRegistre, idCompteRegistre, sens, montant', "1, 1, 'debit', 1", 'sens'],
  ])('interdit de modifier ou de supprimer une ligne de %s', async (table, colonnes, valeurs, colonne) => {
    await migree.query(
      `SET FOREIGN_KEY_CHECKS = 0;
       INSERT INTO ${table} (${colonnes}) VALUES (${valeurs});
       SET FOREIGN_KEY_CHECKS = 1;`,
    );
    await expect(migree.query(`UPDATE ${table} SET ${colonne} = ${colonne}`)).rejects.toThrow(/modifié/);
    await expect(migree.query(`DELETE FROM ${table}`)).rejects.toThrow(/supprimé/);
  });

  it('refuse le schéma initial sur une base déjà remplie, puis se défait et se rejoue', async () => {
    const [initiale] = await charger('migrations');
    await expect(initiale?.up(migree.getQueryInterface())).rejects.toThrow(/base vide/);

    const migrations = await charger('migrations');
    for (const { down } of [...migrations].reverse()) await down(migree.getQueryInterface());
    expect(Object.values(await decrire(migree)).flat()).toEqual([]);

    for (const { up } of migrations) await up(migree.getQueryInterface());
    expect(await decrire(migree)).toEqual(await decrire(reference));
  }, 120_000);
});
