import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { QueryInterface } from 'sequelize';

const sql = readFileSync(join(__dirname, 'sql/20261228090000-donnees-cours.sql'), 'utf8');

export async function up(queryInterface: QueryInterface): Promise<void> {
  await queryInterface.sequelize.query(`START TRANSACTION;\n${sql}\nCOMMIT;`);
}

export async function down(queryInterface: QueryInterface): Promise<void> {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Les données de référence ne peuvent pas être supprimées en production.');
  }
  await queryInterface.sequelize.query(
    `START TRANSACTION;
     DELETE FROM \`verrous\` WHERE \`code\` = 'registre';
     DELETE FROM \`tachesPlanifiees\` WHERE \`code\` = 'cours.alleger';
     UPDATE \`tachesPlanifiees\` SET \`frequence\` = 'toutes les 15 s' WHERE \`code\` = 'cours.actualiser';
     UPDATE \`cryptomonnaies\` SET \`identifiantCours\` = NULL;
     COMMIT;`,
  );
}
