import { expect, test, type Page } from '@playwright/test';
import { IMAGE } from '../parcours/clientsSimules';
import {
  attendreCourriel,
  garderCodesSecours,
  lierApplication,
  verifierJetonsInvisibles,
  type ApplicationAuthentification,
} from './outils';

const email = `client-${Date.now()}@exemple.com`;
const lus = new Set<string>();
const CODE = /\b(\d{6})\b/;
let motDePasse = 'Kivu-2026-ok';
let application: ApplicationAuthentification;

async function seConnecter(page: Page, secret = motDePasse) {
  await page.goto('/connexion');
  await page.getByRole('textbox', { name: 'Adresse email' }).fill(email);
  await page.getByRole('textbox', { name: 'Mot de passe', exact: true }).fill(secret);
  await page.getByRole('button', { name: 'Se connecter' }).click();
}

const saisirCode = async (page: Page, code: string) => {
  await page.getByLabel('Code à 6 chiffres').fill(code);
  await page.getByRole('button', { name: 'Vérifier' }).click();
};

test.describe.configure({ mode: 'serial' });

test("un client s'inscrit et vérifie son email", async ({ page }) => {
  await page.goto('/inscription');
  await page.getByRole('button', { name: 'Continuer' }).click();
  await expect(page.getByText('Ce champ est obligatoire.')).toHaveCount(4);

  await page.getByLabel('Prénom').fill('Roland');
  await page.getByLabel('Nom', { exact: true }).fill('Rugenge');
  await page.getByLabel('Pays').selectOption('cd');
  await expect(page.getByText('+243')).toBeVisible();
  await page.getByLabel('Téléphone Mobile Money').fill('812 345 678');
  await page.getByRole('textbox', { name: 'Adresse email' }).fill(email);
  await page.getByRole('button', { name: 'Continuer' }).click();

  await page.getByRole('textbox', { name: 'Mot de passe', exact: true }).fill('faible');
  await page.getByLabel('Confirmer le mot de passe').fill('autre');
  await page.getByRole('button', { name: 'Créer mon compte' }).click();
  await expect(page.getByText('Respectez tous les critères.')).toBeVisible();
  await page.getByRole('textbox', { name: 'Mot de passe', exact: true }).fill(motDePasse);
  await page.getByLabel('Confirmer le mot de passe').fill(motDePasse);
  await page.getByRole('button', { name: 'Créer mon compte' }).click();

  await expect(page.getByRole('heading', { name: 'Vérifiez votre email' })).toBeVisible();
  const code = await attendreCourriel(email, CODE, lus);
  await saisirCode(page, code === '000000' ? '111111' : '000000');
  await expect(page.getByText('Code incorrect. Il vous reste 4 essais.')).toBeVisible();
  await saisirCode(page, code);
  await page.waitForURL('/tableau-de-bord');
  await verifierJetonsInvisibles(page);
});

test('un email déjà utilisé ramène au champ concerné', async ({ page }) => {
  await page.goto('/inscription');
  await page.getByLabel('Prénom').fill('Autre');
  await page.getByLabel('Nom', { exact: true }).fill('Client');
  await page.getByLabel('Pays').selectOption('cd');
  await page.getByLabel('Téléphone Mobile Money').fill('812 345 679');
  await page.getByRole('textbox', { name: 'Adresse email' }).fill(email);
  await page.getByRole('button', { name: 'Continuer' }).click();
  await page.getByRole('textbox', { name: 'Mot de passe', exact: true }).fill(motDePasse);
  await page.getByLabel('Confirmer le mot de passe').fill(motDePasse);
  await page.getByRole('button', { name: 'Créer mon compte' }).click();
  await expect(page.getByRole('textbox', { name: 'Adresse email' })).toHaveAccessibleDescription(
    'Un compte existe déjà avec cet email.',
  );
  await expect(page.getByLabel('Pays')).toHaveValue('cd');
});

test('un nouvel appareil demande un code et revient à la page voulue', async ({ page }) => {
  await page.goto('/profil/securite');
  await expect(page).toHaveURL('/connexion?suite=%2Fprofil%2Fsecurite');
  await page.getByRole('textbox', { name: 'Adresse email' }).fill(email);
  await page.getByRole('textbox', { name: 'Mot de passe', exact: true }).fill('mauvais');
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page.getByText('Il vous reste 2 essais avant un blocage de 15 minutes.')).toBeVisible();
  await page.getByRole('textbox', { name: 'Mot de passe', exact: true }).fill(motDePasse);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page.getByRole('heading', { name: 'Confirmez votre connexion' })).toBeVisible();
  await saisirCode(page, await attendreCourriel(email, CODE, lus));
  await page.waitForURL('/profil/securite');

  await expect(page.getByText('Roland Rugenge')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Déconnecter / })).toHaveCount(1);
  await page.getByRole('button', { name: 'Tout déconnecter' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Tout déconnecter' }).click();
  await expect(page.getByRole('button', { name: /^Déconnecter / })).toHaveCount(0);

  const reglage = page.getByRole('switch', { name: 'Code par email à la connexion' });
  await expect(reglage).toBeChecked();
  await reglage.click();
  await expect(reglage).toBeEnabled();
  await expect(reglage).not.toBeChecked();

  await page.getByRole('button', { name: 'Modifier le mot de passe' }).click();
  const nouveau = 'Goma-2027-ok';
  await page.getByLabel('Mot de passe actuel').fill(motDePasse);
  await page.getByLabel('Nouveau mot de passe').fill(nouveau);
  await page.getByLabel('Confirmer le mot de passe').fill(nouveau);
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('Mot de passe modifié. Vos autres appareils ont été déconnectés.')).toBeVisible();
  motDePasse = nouveau;

  await page.getByRole('button', { name: 'Se déconnecter' }).click();
  await page.waitForURL('/connexion');
  await page.goto('/profil');
  await expect(page).toHaveURL('/connexion?suite=%2Fprofil');
});

test("un client envoie ses pièces d'identité", async ({ page }) => {
  await seConnecter(page);
  await page.waitForURL('/tableau-de-bord');
  await page.goto('/profil/identite');
  await page.getByLabel('Date de naissance').fill('1995-04-18');
  await page.getByRole('button', { name: 'Continuer' }).click();
  for (const face of ['Recto', 'Verso', 'Selfie']) {
    const name = `${face.toLowerCase()}.png`;
    await page.getByLabel(face, { exact: true }).setInputFiles({ name, mimeType: 'image/png', buffer: IMAGE });
    await expect(page.getByText(`${name} · 0,1 Mo`)).toBeVisible();
  }
  await page.getByRole('button', { name: 'Continuer' }).click();
  await page.getByRole('button', { name: 'Envoyer mes documents' }).click();
  await expect(page.getByRole('heading', { name: 'Documents en cours de vérification' })).toBeVisible();
  await page.reload();
  await expect(page.getByText('Vérification en cours', { exact: true })).toBeVisible();
});

test("un client active l'application d'authentification, puis s'en sert", async ({ page }) => {
  await seConnecter(page);
  await page.waitForURL('/tableau-de-bord');
  await page.goto('/profil/securite/application');
  await page.getByRole('textbox', { name: 'Mot de passe', exact: true }).fill(motDePasse);
  await page.getByRole('button', { name: 'Continuer' }).click();
  application = await lierApplication(page);
  await page.getByRole('button', { name: 'Vérifier et activer' }).click();
  const [secours = ''] = await garderCodesSecours(page);
  await page.getByRole('button', { name: 'Terminer' }).click();
  await expect(page.getByText('8 codes restants sur 8')).toBeVisible();
  // Un retour arrière ne réaffiche pas les codes.
  await page.goBack();
  await expect(page.getByLabel("Code de l'application")).toBeVisible();
  await expect(page.getByText(secours)).toHaveCount(0);
  await page.goForward();
  await page.getByRole('button', { name: 'Se déconnecter' }).click();
  await page.waitForURL('/connexion');

  await seConnecter(page);
  await expect(page.getByRole('heading', { name: 'Validation en deux étapes' })).toBeVisible();
  await page.getByRole('button', { name: 'Utiliser un code de secours' }).click();
  await page.getByLabel('Code de secours').fill(secours);
  await page.getByRole('button', { name: 'Vérifier' }).click();
  await page.waitForURL('/tableau-de-bord');
  await page.goto('/profil/securite');
  await expect(page.getByText('7 codes restants sur 8')).toBeVisible();

  await page.getByRole('button', { name: 'Désactiver' }).click();
  const fenetre = page.getByRole('dialog');
  await fenetre.getByRole('textbox', { name: 'Mot de passe', exact: true }).fill(motDePasse);
  await fenetre.getByLabel("Code de l'application").fill(await application.code());
  await fenetre.getByRole('button', { name: 'Désactiver' }).click();
  await expect(page.getByText("Application d'authentification désactivée.")).toBeVisible();
});

test('un mot de passe oublié se remplace par un lien à usage unique', async ({ page }) => {
  await page.goto('/connexion');
  await page.getByRole('link', { name: 'Mot de passe oublié ?' }).click();
  await page.waitForURL('/mot-de-passe-oublie');
  await page.getByRole('textbox', { name: 'Adresse email' }).fill(email);
  await page.getByRole('button', { name: 'Envoyer le lien' }).click();
  await expect(page.getByRole('heading', { name: 'Vérifiez vos emails' })).toBeVisible();
  const lien = await attendreCourriel(email, /(http\S+#jeton=[\w.-]+)/, lus);

  motDePasse = 'Beni-2028-ok';
  for (const estValable of [true, false]) {
    await page.goto('about:blank');
    await page.goto(lien);
    await expect(page).toHaveURL('/reinitialisation');
    await page.getByRole('textbox', { name: 'Mot de passe', exact: true }).fill(motDePasse);
    await page.getByLabel('Confirmer le mot de passe').fill(motDePasse);
    await page.getByRole('button', { name: 'Enregistrer' }).click();
    const titre = estValable ? 'Mot de passe modifié' : 'Ce lien ne fonctionne plus';
    await expect(page.getByRole('heading', { name: titre })).toBeVisible();
  }
  await seConnecter(page);
  await page.waitForURL('/tableau-de-bord');
});

test("une session fermée ailleurs couvre l'écran", async ({ browser }) => {
  const [a, b] = await Promise.all([browser.newPage(), browser.newPage()]);
  for (const page of [a, b]) {
    await seConnecter(page);
    await page.waitForURL('/tableau-de-bord');
  }
  await a.goto('/profil/securite');
  await a.getByRole('button', { name: 'Tout déconnecter' }).click();
  await a.getByRole('dialog').getByRole('button', { name: 'Tout déconnecter' }).click();
  await expect(a.getByRole('button', { name: /^Déconnecter / })).toHaveCount(0);

  await b.goto('/profil');
  const fenetre = b.getByRole('dialog', { name: 'Session expirée' });
  await expect(fenetre).toBeVisible();
  await fenetre.getByRole('button', { name: 'Se reconnecter' }).click();
  await expect(b).toHaveURL('/connexion?suite=%2Fprofil');
});
