import { parseArgs } from 'node:util';
import { chargerEnv, ErreurConfiguration } from '../config/env';
import { creerContexte } from '../contexte';
import { champEmail, champNom } from '../lib/champs';
import { ErreurMetier } from '../lib/erreurs';
import { creerJournal } from '../lib/journal';
import { z } from '../lib/zod';

/** Crée le premier Super administrateur et affiche son lien d'activation. */
async function executer(): Promise<void> {
  const { values } = parseArgs({ options: { email: { type: 'string' }, nom: { type: 'string' } } });
  const { email, nom } = z.object({ email: champEmail, nom: champNom(160) }).parse(values);
  const env = chargerEnv();
  const contexte = creerContexte(env, creerJournal({ NIVEAU_JOURNAL: 'error' }));
  try {
    const lien = await contexte.invitations.inviterPremierSuperAdmin(email, nom);
    process.stdout.write(`Ouvrez ce lien pour choisir le mot de passe et lier l'application :\n${lien}\n`);
  } finally {
    await contexte.fermer();
  }
}

executer().catch((erreur: unknown) => {
  if (erreur instanceof z.ZodError) {
    process.stderr.write('Usage : npm run equipe:creer-super-admin -- --email=adresse --nom="Prénom Nom"\n');
  } else if (erreur instanceof ErreurMetier || erreur instanceof ErreurConfiguration) {
    process.stderr.write(`${erreur.message}\n`);
  } else {
    process.stderr.write(`Échec : ${erreur instanceof Error ? erreur.name : 'erreur inconnue'}\n`);
  }
  process.exitCode = 1;
});
