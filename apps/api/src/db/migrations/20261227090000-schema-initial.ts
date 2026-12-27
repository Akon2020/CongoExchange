import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { QueryTypes, type QueryInterface } from 'sequelize';

const sql = readFileSync(join(__dirname, 'sql/20261227090000-schema-initial.sql'), 'utf8');

const nomsCrees = (type: 'TABLE' | 'VIEW') =>
  [...sql.matchAll(new RegExp(`^CREATE (?:OR REPLACE )?${type} (\`\\w+\`)`, 'gm'))].map(
    (correspondance) => correspondance[1],
  );

export async function up(queryInterface: QueryInterface): Promise<void> {
  const existantes = await queryInterface.sequelize.query<{ nom: string }>(
    `SELECT TABLE_NAME AS nom FROM information_schema.TABLES
     WHERE TABLE_SCHEMA = DATABASE()
       AND LOWER(TABLE_NAME) NOT IN ('migrationssequelize', 'seederssequelize')`,
    { type: QueryTypes.SELECT },
  );
  if (existantes.length > 0) {
    throw new Error(
      `La base contient déjà ${existantes.length} tables ou vues : le schéma initial exige une base vide.`,
    );
  }
  await queryInterface.sequelize.query(sql);
}

export async function down(queryInterface: QueryInterface): Promise<void> {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Le schéma initial ne peut pas être supprimé en production.');
  }
  await queryInterface.sequelize.query(
    `SET FOREIGN_KEY_CHECKS = 0;
     DROP VIEW IF EXISTS ${nomsCrees('VIEW').join(', ')};
     DROP TABLE IF EXISTS ${nomsCrees('TABLE').join(', ')};
     SET FOREIGN_KEY_CHECKS = 1;`,
  );
}
