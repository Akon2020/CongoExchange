import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { QueryInterface } from 'sequelize';

const sql = readFileSync(join(__dirname, 'sql/20261227090000-donnees-reference.sql'), 'utf8');

export async function up(queryInterface: QueryInterface): Promise<void> {
  await queryInterface.sequelize.query(`START TRANSACTION;\n${sql}\nCOMMIT;`);
}

export async function down(queryInterface: QueryInterface): Promise<void> {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Les données de référence ne peuvent pas être supprimées en production.');
  }
  // Ordre inverse de l'insertion, pour respecter les clés étrangères.
  const tables = [...sql.matchAll(/^INSERT INTO (`\w+`)/gm)].map((c) => c[1]).reverse();
  const suppressions = tables.map((table) => `DELETE FROM ${table};`).join('\n');
  await queryInterface.sequelize.query(`START TRANSACTION;\n${suppressions}\nCOMMIT;`);
}
