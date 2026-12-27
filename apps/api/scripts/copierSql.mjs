// Le compilateur TypeScript ne copie pas les fichiers SQL lus par les migrations et les seeders.
import { cp } from 'node:fs/promises';
import { join } from 'node:path';

const racine = join(import.meta.dirname, '..');

for (const dossier of ['migrations', 'seeders']) {
  await cp(join(racine, 'src/db', dossier, 'sql'), join(racine, 'dist/db', dossier, 'sql'), {
    recursive: true,
  });
}
