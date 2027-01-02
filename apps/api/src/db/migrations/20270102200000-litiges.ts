import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { QueryInterface } from 'sequelize';

const sql = readFileSync(join(__dirname, 'sql/20270102200000-litiges.sql'), 'utf8');

export async function up(queryInterface: QueryInterface): Promise<void> {
  await queryInterface.sequelize.query(sql);
}

export async function down(queryInterface: QueryInterface): Promise<void> {
  await queryInterface.sequelize.query(
    `ALTER TABLE \`remboursements\`
       DROP CONSTRAINT \`chkRemboursements3\`,
       DROP FOREIGN KEY \`fkRemboursementsIdCryptoReseau\`,
       DROP FOREIGN KEY \`fkRemboursementsIdCompteMarchand\`;
     ALTER TABLE \`remboursements\`
       DROP KEY \`idxRemboursementsIdTransactionExterne\`,
       DROP COLUMN \`motifRefus\`, DROP COLUMN \`idCryptoReseau\`, DROP COLUMN \`idCompteMarchand\`;
     ALTER TABLE \`litiges\` DROP COLUMN \`dateAssignation\`, DROP COLUMN \`controles\`;`,
  );
}
