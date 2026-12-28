import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { QueryInterface } from 'sequelize';

const sql = readFileSync(join(__dirname, 'sql/20261228150000-identite-et-fichiers.sql'), 'utf8');

export async function up(queryInterface: QueryInterface): Promise<void> {
  await queryInterface.sequelize.query(sql);
}

export async function down(queryInterface: QueryInterface): Promise<void> {
  await queryInterface.sequelize.query(
    `ALTER TABLE \`fichiers\` DROP KEY \`idxFichiersDateSuppressionPrevue\`;
     ALTER TABLE \`verificationsIdentite\`
       DROP FOREIGN KEY \`fkVerificationsIdentiteIdPaysDocument\`,
       DROP KEY \`fkVerificationsIdentiteIdPaysDocument\`,
       DROP COLUMN \`idPaysDocument\`;`,
  );
}
