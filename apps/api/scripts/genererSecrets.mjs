// Affiche des secrets neufs, à copier dans .env ou dans cPanel.
import process from 'node:process';
import { randomBytes } from 'node:crypto';

for (const nom of ['JWT_SECRET_ACCES', 'JWT_SECRET_RAFRAICHISSEMENT', 'CLE_CHIFFREMENT']) {
  process.stdout.write(`${nom}=${randomBytes(32).toString('base64')}\n`);
}
