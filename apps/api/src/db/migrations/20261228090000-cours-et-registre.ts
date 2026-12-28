import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { QueryInterface } from 'sequelize';

const sql = readFileSync(join(__dirname, 'sql/20261228090000-cours-et-registre.sql'), 'utf8');

export async function up(queryInterface: QueryInterface): Promise<void> {
  await queryInterface.sequelize.query(sql);
}

export async function down(queryInterface: QueryInterface): Promise<void> {
  await queryInterface.sequelize.query(
    `ALTER TABLE \`comptesRegistre\`
       DROP KEY \`uqComptesRegistreIdentite\`,
       ADD UNIQUE KEY \`uqComptesRegistreTypeIdUtilisateurIdCryptoCodeDevise\` (\`type\`, \`idUtilisateur\`, \`idCrypto\`, \`codeDevise\`);
     ALTER TABLE \`coursCrypto\`
       DROP COLUMN \`plusHaut24hUsd\`, DROP COLUMN \`plusBas24hUsd\`, DROP COLUMN \`rangCapitalisation\`;
     ALTER TABLE \`cryptomonnaies\` DROP COLUMN \`identifiantCours\`;`,
  );
}
