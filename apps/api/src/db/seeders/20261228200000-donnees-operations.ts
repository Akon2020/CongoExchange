import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { QueryInterface } from 'sequelize';

const sql = readFileSync(join(__dirname, 'sql/20261228200000-donnees-operations.sql'), 'utf8');

export async function up(queryInterface: QueryInterface): Promise<void> {
  await queryInterface.sequelize.query(`START TRANSACTION;\n${sql}\nCOMMIT;`);
}

export async function down(queryInterface: QueryInterface): Promise<void> {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Les données de référence ne peuvent pas être supprimées en production.');
  }
  await queryInterface.sequelize.query(
    `START TRANSACTION;
     DELETE FROM \`modelesMessages\` WHERE \`canal\` = 'email' AND (\`code\` IN ('venteTerminee', 'envoiRecu', 'codeRetrait', 'retraitEnvoye',
       'operationRejetee', 'precisionDemandee', 'codeNumeroMobileMoney') OR (\`code\` = 'achatTermine' AND \`langue\` = 'en'));
     DELETE FROM \`parametres\` WHERE \`cle\` = 'ordres.validiteAdresseMinutes';
     COMMIT;`,
  );
}
