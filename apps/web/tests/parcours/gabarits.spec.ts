import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { ouvrirSession, preparation, profilAgent, refus, simulerApi } from './apiSimulee';

// Le contraste se mesure sur les couleurs finales, pas pendant le fondu d'un bouton qui s'active.
test.use({ contextOptions: { reducedMotion: 'reduce' } });

const PUBLIQUES = [
  '/',
  '/en',
  '/composants',
  '/adresse-inconnue',
  '/connexion',
  '/inscription',
  '/en/inscription',
  '/mot-de-passe-oublie',
  '/reinitialisation#jeton=jeton-de-test-0123456789',
  '/admin/connexion',
  '/admin/mot-de-passe-oublie',
  '/admin/rejoindre#jeton=jeton-de-test-0123456789',
];
const CLIENT = [
  '/tableau-de-bord',
  '/en/tableau-de-bord',
  '/marches',
  '/marches/eth',
  '/portefeuille',
  '/activite',
  '/activite/ce-48213',
  '/activite/ce-47302',
  '/activite/ce-48300',
  '/activite/ce-48301',
  '/acheter',
  '/vendre',
  '/convertir',
  '/envoyer',
  '/retirer',
  '/profil',
  '/profil/securite',
  '/profil/identite',
  '/en/profil/securite',
];
const EQUIPE = [
  '/admin',
  '/admin/profil',
  '/admin/administration/equipe',
  '/admin/administration/audit',
  '/admin/administration/audit/104',
  '/admin/operations/file-de-validation',
  '/admin/operations/file-de-validation/ce-48213',
  '/admin/operations/file-de-validation/ce-48214',
  '/admin/operations/retraits',
  '/admin/operations/transferts',
  '/admin/clients/utilisateurs',
  '/admin/clients/utilisateurs/21',
  '/admin/clients/verifications',
  '/admin/clients/verifications/31',
  '/admin/configuration/taux-et-frais',
  '/admin/configuration/regles-et-limites',
  '/admin/configuration/pays-et-operateurs',
  '/admin/configuration/cryptos-et-reseaux',
  '/admin/configuration/parametres-generaux',
  '/admin/configuration/modeles-de-messages',
  '/admin/configuration/modifications',
  '/admin/finance/moyens-de-paiement',
  '/admin/supervision/versions',
];

/** Les données simulées sont affichées. La galerie montre des squelettes à dessein. */
const attendreDonnees = (page: Page) => expect(page.locator('main .animate-pulse')).toHaveCount(0);

async function verifier(page: Page) {
  await expect(page.locator('main h1, header h1')).toHaveCount(1);
  const debordement = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(debordement).toBe(0);
  // WCAG 1.4.3 exempte les logotypes et les éléments purement décoratifs du contraste minimal.
  const { violations } = await new AxeBuilder({ page })
    .exclude('[data-exempt-contraste]')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(violations.flatMap((v) => v.nodes.map((n) => `${v.id} : ${n.html}`))).toEqual([]);
}

for (const [espace, chemins] of [
  [null, PUBLIQUES],
  ['client', CLIENT],
  ['equipe', EQUIPE],
] as const) {
  for (const chemin of chemins) {
    test(`${chemin} : accessible, sans débordement ni erreur`, async ({ page, context }) => {
      const erreurs: string[] = [];
      page.on('pageerror', (erreur) => erreurs.push(erreur.message));
      await simulerApi(page);
      if (espace) await ouvrirSession(context, espace);
      const reponse = await page.goto(chemin);
      expect(reponse?.status()).toBe(chemin === '/adresse-inconnue' ? 404 : 200);
      if (chemin !== '/composants') await attendreDonnees(page);
      await verifier(page);
      expect(erreurs).toEqual([]);
    });
  }
}

test('étape du QR code : accessible, sans débordement', async ({ page, context }) => {
  await simulerApi(page);
  await ouvrirSession(context, 'client');
  await page.goto('/profil/securite/application');
  await page.getByRole('textbox', { name: 'Mot de passe', exact: true }).fill('Kivu-2026');
  await page.getByRole('button', { name: 'Continuer' }).click();
  await expect(page.getByText('Scannez le QR code')).toBeVisible();
  await verifier(page);
});

test("activation de l'équipe : accessible, sans débordement", async ({ page }) => {
  await simulerApi(page, {
    'POST /v1/equipe/auth/connexion': {
      corps: { etape: 'activationTotp', jetonEtape: 'jeton-etape-de-test-0001', dateExpiration: '', preparation },
    },
  });
  await page.goto('/admin/connexion');
  await page.getByLabel('Email professionnel').fill('awa@congo-exchange.com');
  await page.getByRole('textbox', { name: 'Mot de passe', exact: true }).fill('Kivu-2026');
  await page.getByRole('button', { name: 'Continuer' }).click();
  await expect(page.getByRole('heading', { name: 'Activez la validation en deux étapes' })).toBeVisible();
  await verifier(page);
});

test('accès refusé et erreur de chargement : accessibles, sans débordement', async ({ page, context }) => {
  await ouvrirSession(context, 'equipe');
  await simulerApi(page, { 'GET /v1/equipe/moi': { corps: profilAgent } });
  await page.goto('/admin/administration/audit');
  await expect(page.getByRole('heading', { name: 'Accès non autorisé' })).toBeVisible();
  await verifier(page);

  await page.unrouteAll();
  await simulerApi(page, { 'GET /v1/equipe/membres': refus(422, 'VALIDATION_ECHOUEE') });
  await page.goto('/admin/administration/equipe');
  await expect(page.getByText('Référence req_test01')).toBeVisible();
  await verifier(page);
});
