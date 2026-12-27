import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { QueryInterface } from 'sequelize';

const sql = readFileSync(join(__dirname, 'sql/20261227200000-configuration.sql'), 'utf8');

export async function up(queryInterface: QueryInterface): Promise<void> {
  await queryInterface.sequelize.query(sql);
}

/** Échoue s'il reste des demandes sur une autre table que `parametres` : l'historique n'est pas supprimé. */
export async function down(queryInterface: QueryInterface): Promise<void> {
  await queryInterface.sequelize.query(
    `ALTER TABLE \`modificationsParametres\`
       DROP CONSTRAINT \`chkModificationsParametres2\`,
       DROP KEY \`idxModificationsParametresEntiteIdEntite\`,
       MODIFY COLUMN \`idParametre\` BIGINT UNSIGNED NOT NULL COMMENT 'Paramètre.',
       DROP COLUMN \`entite\`, DROP COLUMN \`idEntite\`, DROP COLUMN \`nature\`,
       DROP COLUMN \`section\`, DROP COLUMN \`libelle\`,
       MODIFY COLUMN \`ancienneValeur\` JSON NOT NULL COMMENT 'Valeur avant.',
       MODIFY COLUMN \`nouvelleValeur\` JSON NOT NULL COMMENT 'Valeur demandée.',
       COMMENT = 'Demandes de modification, approbation et historique, avec retour arrière possible.';`,
  );
}
