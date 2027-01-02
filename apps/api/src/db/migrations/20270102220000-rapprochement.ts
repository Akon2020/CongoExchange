import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { QueryInterface } from 'sequelize';

const sql = readFileSync(join(__dirname, 'sql/20270102220000-rapprochement.sql'), 'utf8');

export async function up(queryInterface: QueryInterface): Promise<void> {
  await queryInterface.sequelize.query(sql);
}

export async function down(queryInterface: QueryInterface): Promise<void> {
  await queryInterface.sequelize.query(
    `ALTER TABLE \`lignesReleves\` DROP KEY \`idxLignesRelevesIdTransactionOperateur\`;
     ALTER TABLE \`relevesOperateurs\` DROP COLUMN \`dateDebut\`;`,
  );
}
