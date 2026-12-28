import { chargerEnv, ErreurConfiguration } from '../config/env';
import { creerContexte } from '../contexte';
import { creerJournal } from '../lib/journal';
import { ErreurTache } from '../modules/taches/taches.service';

/** Lance une tâche planifiée : `node dist/jobs/lancer.js cours.actualiser`. Appelé par cron. */
async function lancer(code: string | undefined): Promise<void> {
  const env = chargerEnv();
  const contexte = creerContexte(env, creerJournal(env));
  try {
    if (!code) throw new ErreurTache(`Tâche attendue : ${contexte.tachesPlanifiees.codes.join(', ')}`);
    if ((await contexte.tachesPlanifiees.executer(code)) === 'echouee') process.exitCode = 1;
  } finally {
    await contexte.fermer();
  }
}

lancer(process.argv[2]).catch((erreur: unknown) => {
  const estConnue = erreur instanceof ErreurTache || erreur instanceof ErreurConfiguration;
  const nom = erreur instanceof Error ? erreur.name : 'erreur inconnue';
  process.stderr.write(`${estConnue ? erreur.message : `Échec : ${nom}`}\n`);
  process.exitCode = 1;
});
