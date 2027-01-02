import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { QueryInterface } from 'sequelize';

const sql = readFileSync(join(__dirname, 'sql/20270102180000-notifications.sql'), 'utf8');

export async function up(queryInterface: QueryInterface): Promise<void> {
  await queryInterface.sequelize.query(sql);
}

export async function down(queryInterface: QueryInterface): Promise<void> {
  await queryInterface.sequelize.query(
    `ALTER TABLE \`notifications\` DROP COLUMN \`code\`;
     ALTER TABLE \`envoisMessages\`
       DROP KEY \`idxEnvoisMessagesStatutDateProchainEssai\`,
       DROP COLUMN \`dateLimite\`, DROP COLUMN \`dateProchainEssai\`, DROP COLUMN \`contenuChiffre\`;`,
  );
}
