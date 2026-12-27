import { creerEnvFictif } from '../config/envFictif';
import { creerContexte } from '../contexte';
import { creerJournal } from '../lib/journal';
import { creerModules } from '../modules';
import { comparerRoutes } from './comparerRoutes';
import { genererDocument } from './openapi';

const env = creerEnvFictif();
const modules = creerModules(creerContexte(env, creerJournal(env)));
const { nonDocumentees, sansRoute } = comparerRoutes(modules, genererDocument());

for (const route of nonDocumentees) process.stderr.write(`Route non documentée : ${route}\n`);
for (const route of sansRoute) process.stderr.write(`Documentation sans route : ${route}\n`);

if (nonDocumentees.length + sansRoute.length > 0) {
  process.exitCode = 1;
} else {
  process.stdout.write('Toutes les routes sont documentées.\n');
}
