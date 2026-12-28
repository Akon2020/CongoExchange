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

async function inviter(nom: string, email: string, role: RegExp) {
  await admin.getByRole('button', { name: 'Inviter' }).click();
  await admin.getByLabel('Nom complet').fill(nom);
  await admin.getByLabel('Email professionnel').fill(email);
  await admin.getByRole('radio', { name: role }).check();
  await admin.getByRole('button', { name: "Envoyer l'invitation" }).click();
  await expect(admin.getByText(`Invitation envoyée à ${email}.`)).toBeVisible();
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
  await inviter('Awa Diallo', emailAgent, /^Agent de validation/);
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

test("il valide l'identité d'un client, qui en est prévenu par email", async () => {
  await admin.goto('/admin/clients/verifications');
  await admin.getByRole('link', { name: /Roland Rugenge/ }).click();
  await admin.getByRole('button', { name: 'Agrandir : Selfie' }).click();
  await expect(admin.getByRole('dialog', { name: 'Selfie' }).getByRole('img')).toBeVisible();
  await admin.keyboard.press('Escape');
  for (const controle of await admin.getByRole('checkbox').all()) await controle.check();
  await admin.getByRole('button', { name: "Valider l'identité" }).click();
  await expect(admin.getByText(/^Par Jonas Ka, le /)).toBeVisible();
  await attendreCourriel('client-', /identité est vérifiée/, lus);

  await admin.getByRole('link', { name: 'Voir la fiche du client' }).click();
  await expect(admin.getByText('Identité vérifiée')).toBeVisible();
  await admin.getByLabel('Ajouter une note interne').fill('Documents conformes');
  await admin.getByRole('button', { name: 'Enregistrer la note' }).click();
  await expect(admin.getByRole('listitem').filter({ hasText: 'Documents conformes' })).toBeVisible();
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

test("un réglage sensible change après l'approbation d'une autre personne", async ({ browser, page }) => {
  const achatMinimum = () =>
    page.evaluate(async (url) => {
      const reponse = await fetch(`${url}/v1/config/public`);
      const { parametres } = (await reponse.json()) as { parametres: Record<string, unknown> };
      return parametres['limites.achat.minimum'];
    }, URL_API);
  const email = `finance-${Date.now()}@exemple.com`;
  await admin.goto('/admin/administration/equipe');
  await inviter('Grace Mbuyi', email, /^Finance/);
  const finance = await browser.newPage();
  await rejoindre(finance, await attendreCourriel(email, /(http\S+#jeton=[\w.-]+)/, lus));
  await page.goto('/');
  const avant = String(await achatMinimum());
  const apres = String(Number(avant) + 5);

  await finance.goto('/admin/configuration/regles-et-limites');
  const champ = finance.getByRole('textbox', { name: 'Achat minimum', exact: true });
  await champ.fill(apres);
  await finance.getByRole('button', { name: 'Soumettre pour approbation' }).click();
  const fenetre = finance.getByRole('dialog', { name: 'Vérifier les modifications' });
  await fenetre.getByLabel('Motif de la modification').fill('Frais de réseau en hausse');
  await fenetre.getByRole('button', { name: 'Soumettre pour approbation' }).click();
  await expect(finance.getByText(/^Modification soumise/)).toBeVisible();
  await expect(champ).toBeDisabled();
  await finance.goto('/admin/configuration/modifications');
  await expect(finance.getByRole('button', { name: 'Annuler ma demande' })).toBeVisible();
  await expect(finance.getByRole('button', { name: 'Approuver' })).toHaveCount(0);
  expect(await achatMinimum()).toBe(avant);

  await admin.goto('/admin/configuration/modifications');
  await admin.getByRole('button', { name: 'Approuver' }).click();
  await expect(admin.getByText('Modification approuvée et appliquée : Achat minimum.')).toBeVisible();
  expect(await achatMinimum()).toBe(apres);

  await admin.getByRole('button', { name: 'Restaurer : Achat minimum' }).first().click();
  await admin.getByLabel('Motif de la modification').fill('Retour à la valeur initiale');
  await admin.getByRole('dialog').getByRole('button', { name: 'Restaurer' }).click();
  await finance.reload();
  await finance.getByRole('button', { name: 'Approuver' }).click();
  await expect(finance.getByText('Modification approuvée et appliquée : Achat minimum.')).toBeVisible();
  expect(await achatMinimum()).toBe(avant);
  await finance.close();
});

test("la maintenance s'annonce aux clients dès son enregistrement", async ({ page }) => {
  const regler = async (annonce: string) => {
    await admin.goto('/admin/configuration/parametres-generaux');
    await admin.getByRole('switch', { name: 'Mode maintenance' }).click();
    await admin.getByRole('textbox', { name: 'Message de maintenance' }).fill(annonce);
    await admin.getByRole('button', { name: 'Enregistrer' }).click();
    const fenetre = admin.getByRole('dialog', { name: 'Vérifier les modifications' });
    await fenetre.getByLabel('Motif de la modification').fill('Entretien prévu');
    await fenetre.getByRole('button', { name: 'Enregistrer' }).click();
    await expect(admin.getByText('2 modifications enregistrées et appliquées.')).toBeVisible();
  };
  await regler('Retour vers 4 h.');
  await page.goto('/');
  await expect(page.getByText('Retour vers 4 h.')).toBeVisible();
  await regler('');
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByText('Retour vers 4 h.')).toHaveCount(0);
});

test('un message modifié est envoyé en essai', async () => {
  await admin.goto('/admin/configuration/modeles-de-messages');
  await admin.getByRole('button', { name: /^Mot de passe modifié/ }).click();
  await admin.getByLabel('Objet').fill('Mot de passe changé (essai)');
  await admin.getByRole('button', { name: 'Envoyer un test' }).click();
  await expect(admin.getByText('Message de test envoyé à admin@exemple.com.')).toBeVisible();
  await attendreCourriel('admin@exemple.com', /changé.*essai|essai/i, lus);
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
