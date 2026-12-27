import { expect, test, type Page } from '@playwright/test';
import {
  attendreCourriel,
  garderCodesSecours,
  lierApplication,
  verifierJetonsInvisibles,
  type ApplicationAuthentification,
} from './outils';

const URL_API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';
const MOT_DE_PASSE = 'Kivu-Equipe-2026!';
const emailAgent = `agent-${Date.now()}@exemple.com`;
const lus = new Set<string>();
let agent: ApplicationAuthentification;
let admin: Page;

/** De l'invitation au back-office, application d'authentification comprise. */
async function rejoindre(page: Page, lien: string) {
  await page.goto(lien);
  await expect(page).toHaveURL('/admin/rejoindre');
  await page.getByRole('textbox', { name: 'Mot de passe', exact: true }).fill(MOT_DE_PASSE);
  await page.getByLabel('Confirmer le mot de passe').fill(MOT_DE_PASSE);
  await page.getByRole('button', { name: 'Continuer' }).click();
  const application = await lierApplication(page);
  await page.getByRole('button', { name: 'Activer et accéder au back-office' }).click();
  await garderCodesSecours(page);
  await page.getByRole('button', { name: 'Accéder au back-office' }).click();
  await page.waitForURL('/admin');
  return application;
}

test.describe.configure({ mode: 'serial' });

test.beforeAll(async ({ browser }) => {
  admin = await browser.newPage();
});

test('le premier Super administrateur rejoint le back-office', async () => {
  const lien = process.env.LIEN_SUPER_ADMIN;
  expect(lien, 'LIEN_SUPER_ADMIN : lien affiché par la commande equipe:creer-super-admin').toBeTruthy();
  await admin.goto('/admin/administration/equipe');
  await expect(admin).toHaveURL('/admin/connexion?suite=%2Fadmin%2Fadministration%2Fequipe');
  await rejoindre(admin, lien ?? '');
  await verifierJetonsInvisibles(admin);
});

test('il invite un agent, qui ne voit que ce que son rôle permet', async ({ browser }) => {
  await admin.goto('/admin/administration/equipe');
  await expect(admin.getByRole('heading', { name: 'Membres · 1' })).toBeVisible();
  await admin.getByRole('button', { name: 'Inviter' }).click();
  await admin.getByLabel('Nom complet').fill('Awa Diallo');
  await admin.getByLabel('Email professionnel').fill(emailAgent);
  await admin.getByRole('radio', { name: /^Agent de validation/ }).check();
  await admin.getByRole('button', { name: "Envoyer l'invitation" }).click();
  await expect(admin.getByText(`Invitation envoyée à ${emailAgent}.`)).toBeVisible();
  await expect(admin.getByRole('heading', { name: 'Invitations en attente · 1' })).toBeVisible();

  const page = await browser.newPage();
  agent = await rejoindre(page, await attendreCourriel(emailAgent, /(http\S+#jeton=[\w.-]+)/, lus));
  await expect(page.getByRole('link', { name: /Awa Diallo/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Opérations' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Administration' })).toHaveCount(0);

  await page.goto('/admin/administration/audit');
  await expect(page.getByRole('heading', { name: 'Accès non autorisé' })).toBeVisible();
  // L'écran masque, l'API décide.
  const statuts = await page.evaluate(
    (url) =>
      Promise.all(
        ['/v1/audit', '/v1/equipe/membres'].map(async (chemin) =>
          fetch(url + chemin, { credentials: 'include', headers: { 'X-Platform': 'backoffice' } }).then(
            (reponse) => reponse.status,
          ),
        ),
      ),
    URL_API,
  );
  expect(statuts).toEqual([403, 403]);
  await page.close();
});

test("il change le rôle de l'agent, puis suspend son compte", async ({ page }) => {
  await admin.goto('/admin/administration/equipe');
  await admin.getByRole('button', { name: 'Gérer Awa Diallo' }).click();
  await admin.getByRole('button', { name: 'Changer le rôle' }).click();
  await admin.getByRole('radio', { name: /^Auditeur/ }).check();
  await admin.getByLabel('Motif').fill('Changement de poste');
  await admin.getByRole('button', { name: 'Confirmer' }).click();
  await expect(admin.getByRole('row', { name: /Awa Diallo/ })).toContainText('Auditeur');

  await page.goto('/admin/connexion');
  await page.getByLabel('Email professionnel').fill(emailAgent);
  await page.getByRole('textbox', { name: 'Mot de passe', exact: true }).fill(MOT_DE_PASSE);
  await page.getByRole('button', { name: 'Continuer' }).click();
  await page.getByLabel('Code à 6 chiffres').fill(await agent.code());
  await page.getByRole('button', { name: 'Vérifier' }).click();
  await page.waitForURL('/admin');
  await page.goto('/admin/administration/equipe');
  await expect(page.getByText('Lecture seule : votre rôle permet de consulter cette page')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Inviter' })).toHaveCount(0);

  await admin.getByRole('button', { name: 'Gérer Awa Diallo' }).click();
  await admin.getByRole('button', { name: 'Suspendre' }).click();
  await admin.getByLabel('Motif').fill('Départ en congé');
  await admin.getByRole('button', { name: 'Confirmer' }).click();
  await expect(admin.getByRole('row', { name: /Awa Diallo/ })).toContainText('Suspendu');
  await page.reload();
  await expect(page.getByRole('dialog', { name: 'Session expirée' })).toBeVisible();
});

test("le journal d'audit retrace ces actions et reste intact", async () => {
  await admin.goto('/admin/administration/audit');
  await admin.getByLabel('Action').selectOption('membre.roleModifie');
  await expect(admin.getByRole('row')).toHaveCount(2);
  await admin.getByRole('link', { name: 'Rôle modifié' }).click();
  await expect(admin.getByText('"role": "agentValidation"')).toBeVisible();
  await expect(admin.getByText('"role": "auditeur"')).toBeVisible();
  await expect(admin.getByText('Changement de poste', { exact: true })).toBeVisible();
  await admin.getByRole('link', { name: 'Retour au journal' }).click();
  await admin.getByRole('button', { name: "Vérifier l'intégrité" }).click();
  await expect(admin.getByText(/^Journal intact : \d+ entrées vérifiées\.$/)).toBeVisible();
});

test('un membre règle son profil', async () => {
  await admin.goto('/admin/profil');
  await admin.getByLabel('Nom complet').fill('Jonas Kabila');
  await admin.getByLabel('Thème').selectOption('sombre');
  await admin.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(admin.getByText('Modifications enregistrées.')).toBeVisible();
  await expect(admin.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(admin.getByRole('link', { name: /Jonas Kabila/ })).toBeVisible();
  const resume = admin.getByRole('switch', { name: 'Résumé quotidien par Email' });
  await resume.click();
  await expect(resume).toBeEnabled();
  await admin.reload();
  await expect(resume).toBeChecked();
  await admin.getByRole('button', { name: 'Se déconnecter' }).click();
  await admin.waitForURL('/admin/connexion');
});
