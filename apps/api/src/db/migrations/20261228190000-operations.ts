import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { QueryInterface } from 'sequelize';

const sql = readFileSync(join(__dirname, 'sql/20261228190000-operations.sql'), 'utf8');

export async function up(queryInterface: QueryInterface): Promise<void> {
  await queryInterface.sequelize.query(sql);
}

export async function down(queryInterface: QueryInterface): Promise<void> {
  await queryInterface.sequelize.query(
    `ALTER TABLE \`detailsRetraits\` DROP KEY \`idxDetailsRetraitsTxid\`;
     ALTER TABLE \`detailsVentes\`
       DROP KEY \`idxDetailsVentesIdTransactionPaiement\`,
       DROP KEY \`idxDetailsVentesTxidReception\`;
     ALTER TABLE \`detailsAchats\`
       DROP KEY \`idxDetailsAchatsTxidEnvoi\`,
       DROP KEY \`idxDetailsAchatsIdTransactionMobileMoney\`;`,
  );
}
