// Copie les tokens React Native du design system dans l'application.
// `npm run tokens` écrit le fichier, `npm run tokens:check` vérifie qu'il est à jour.
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const racine = join(import.meta.dirname, '..');
const source = join(racine, '../../docs/design/02-design-system/tokens/theme.ts');
const cible = join(racine, 'src/theme/tokens.ts');
const lire = async (chemin) => (await readFile(chemin, 'utf8')).replaceAll('\r\n', '\n');

const attendu = `// Fichier généré par \`npm run tokens\`. Ne pas modifier à la main.\n\n${await lire(source)}`;

if (!process.argv.includes('--verifier')) {
  await writeFile(cible, attendu);
} else if ((await lire(cible)) !== attendu) {
  console.error('src/theme/tokens.ts est obsolète : lancer `npm run tokens`.');
  process.exit(1);
}
