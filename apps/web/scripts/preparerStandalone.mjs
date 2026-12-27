// La sortie autonome de Next.js ne contient ni les fichiers statiques ni le dossier public.
import { cp } from 'node:fs/promises';
import { existsSync } from 'node:fs';

await cp('.next/static', '.next/standalone/.next/static', { recursive: true });
if (existsSync('public')) await cp('public', '.next/standalone/public', { recursive: true });
