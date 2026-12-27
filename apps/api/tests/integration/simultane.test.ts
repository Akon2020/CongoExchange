import type { Response } from 'supertest';
import { codeTotp, lireCode, navigateur, preparerApi, type Api } from './outils/base';

/**
 * Des clients différents agissent au même moment : aucun ne doit subir d'interblocage MySQL (erreur 500)
 * à cause des lignes d'un autre.
 */
const NOMBRE = 12;
const MOT_DE_PASSE = 'Kivu2026';

let api: Api;
beforeAll(async () => {
  api = await preparerApi('simultane');
}, 120_000);
afterAll(() => api.fermer());

const statuts = (reponses: Response[]) => reponses.map(({ status }) => status);
const tous = (statut: number) => Array.from({ length: NOMBRE }, () => statut);

it('inscrit, vérifie et protège plusieurs clients au même moment', async () => {
  const clients = Array.from({ length: NOMBRE }, (_, i) => ({
    email: `simultane${i}@exemple.test`,
    site: navigateur(api.app),
  }));

  const inscriptions = await Promise.all(
    clients.map(({ email, site }, i) =>
      site('post', '/v1/auth/inscription', {
        prenom: 'Roland',
        nom: 'Rugenge',
        email,
        motDePasse: MOT_DE_PASSE,
        pays: 'cd',
        telephone: `08123456${String(i).padStart(2, '0')}`,
        accepteConditions: true,
      }),
    ),
  );
  expect(statuts(inscriptions)).toEqual(tous(201));

  const codes = await Promise.all(clients.map(async ({ email }) => lireCode(await api.dernierEmail(email))));
  const validations = await Promise.all(
    clients.map(({ site }, i) => {
      const { jetonEtape } = inscriptions[i]?.body as { jetonEtape: string };
      return site('post', '/v1/auth/inscription/verification', { jetonEtape, code: codes[i] });
    }),
  );
  expect(statuts(validations)).toEqual(tous(200));

  const preparations = await Promise.all(
    clients.map(({ site }) => site('post', '/v1/compte/totp/preparation', { motDePasse: MOT_DE_PASSE })),
  );
  expect(statuts(preparations)).toEqual(tous(200));

  const activations = await Promise.all(
    clients.map(({ site }, i) => {
      const { secret, jetonActivation } = preparations[i]?.body as { secret: string; jetonActivation: string };
      return site('post', '/v1/compte/totp/activation', { jetonActivation, code: codeTotp(secret) });
    }),
  );
  expect(statuts(activations)).toEqual(tous(200));

  // Les écritures simultanées gardent un journal d'audit complet et chaîné dans l'ordre.
  expect(await api.contexte.audit.verifierChaine()).toMatchObject({ estIntacte: true });
});
