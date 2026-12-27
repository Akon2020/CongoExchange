import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { QueryInterface } from 'sequelize';

const sql = readFileSync(join(__dirname, 'sql/20261227150000-identite-et-acces.sql'), 'utf8');

export async function up(queryInterface: QueryInterface): Promise<void> {
  await queryInterface.sequelize.query(sql);
}

export async function down(queryInterface: QueryInterface): Promise<void> {
  await queryInterface.sequelize.query(
    `DROP TABLE \`verrous\`;
     ALTER TABLE \`sessions\` DROP KEY \`uqSessionsJetonPrecedentHash\`,
       DROP COLUMN \`jetonPrecedentHash\`, DROP COLUMN \`dateRotation\`;
     ALTER TABLE \`membresEquipe\`
       DROP COLUMN \`dateModificationMotDePasse\`, DROP COLUMN \`dernierPasTotp\`;
     ALTER TABLE \`utilisateurs\`
       DROP COLUMN \`estNumeroWhatsapp\`, DROP COLUMN \`dateModificationMotDePasse\`,
       DROP COLUMN \`dernierPasTotp\`, DROP COLUMN \`exigeCodeNouvelAppareil\`,
       DROP COLUMN \`autoriseMultiAppareils\`;`,
  );
}
