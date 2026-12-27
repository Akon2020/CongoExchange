import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { QueryInterface } from 'sequelize';

const sql = readFileSync(join(__dirname, 'sql/20261227150000-donnees-identite.sql'), 'utf8');

/** Ne remplace que le texte d'origine : un modèle modifié depuis le back-office est conservé. */
const remplacerDelai = (ancien: string, nouveau: string) =>
  `UPDATE \`modelesMessages\`
   SET \`contenu\` = REPLACE(\`contenu\`, 'dans ${ancien} minutes', 'dans ${nouveau} minutes')
   WHERE \`code\` = 'codeVerification' AND \`canal\` = 'email' AND \`langue\` = 'fr';`;

export async function up(queryInterface: QueryInterface): Promise<void> {
  await queryInterface.sequelize.query(
    `START TRANSACTION;\n${sql}\n${remplacerDelai('10', '{{minutes}}')}\nCOMMIT;`,
  );
}

export async function down(queryInterface: QueryInterface): Promise<void> {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Les données de référence ne peuvent pas être supprimées en production.');
  }
  const cles = [...sql.matchAll(/^\('((?:sessions|codes|motDePasse)\.\w+)'/gm)].map((c) => `'${c[1]}'`);
  await queryInterface.sequelize.query(
    `START TRANSACTION;
     DELETE FROM \`verrous\` WHERE \`code\` = 'audit';
     DELETE FROM \`parametres\` WHERE \`cle\` IN (${cles.join(', ')});
     DELETE FROM \`modelesMessages\` WHERE \`langue\` = 'en' AND \`code\` = 'codeVerification'
       OR \`code\` IN ('reinitialisationMotDePasse', 'motDePasseModifie', 'invitationEquipe');
     ${remplacerDelai('{{minutes}}', '10')}
     COMMIT;`,
  );
}
