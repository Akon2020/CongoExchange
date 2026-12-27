import { expect, test } from '@playwright/test';
import { compte, etapeEmail, ouvrirSession, profil, refus, simulerApi } from './apiSimulee';

test("l'espace client adapte sa navigation au format", async ({ page, context }) => {
  await simulerApi(page);
  await ouvrirSession(context, 'client');
  await page.goto('/tableau-de-bord');
  const largeur = page.viewportSize()?.width ?? 0;
  const laterale = page.locator('aside');

  if (largeur < 768) {
    await expect(laterale).toBeHidden();
    await expect(page.getByRole('link', { name: 'Accueil' })).toHaveAttribute('aria-current', 'page');
    return;
  }
  expect((await laterale.boundingBox())?.width).toBe(largeur < 1024 ? 80 : 256);
  await expect(laterale.getByRole('link', { name: 'Tableau de bord' })).toHaveAttribute('aria-current', 'page');
});

test('« Échanger » propose six opérations et rend le focus à la fermeture', async ({ page, context }) => {
  await simulerApi(page);
  await ouvrirSession(context, 'client');
  await page.goto('/tableau-de-bord');
  const bouton = page.getByRole('button', { name: 'Échanger' });
  await bouton.click();
  const feuille = page.getByRole('dialog', { name: 'Que voulez-vous faire ?' });
  await expect(feuille.getByRole('link')).toHaveCount(6);
  await page.keyboard.press('Escape');
  await expect(feuille).toBeHidden();
  await expect(bouton).toBeFocused();
});

test('le menu du back-office ouvre un seul groupe à la fois', async ({ page, context }) => {
  await simulerApi(page);
  await ouvrirSession(context, 'equipe');
  await page.goto('/admin');
  if ((page.viewportSize()?.width ?? 0) < 768) {
    await page.getByRole('button', { name: 'Ouvrir le menu' }).click();
  }
  await page.getByRole('button', { name: 'Finance' }).click();
  await expect(page.getByRole('link', { name: 'Rapprochement' })).toBeVisible();
  await page.getByRole('button', { name: 'Clients' }).click();
  await expect(page.getByRole('link', { name: 'Vérifications KYC' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Rapprochement' })).toBeHidden();
});

test('la langue change depuis le site public', async ({ page }) => {
  await page.goto('/');
  if ((page.viewportSize()?.width ?? 0) < 1024) {
    await page.getByRole('button', { name: 'Ouvrir le menu' }).click();
  }
  await page.getByRole('combobox', { name: 'Langue' }).selectOption('en');
  await expect(page).toHaveURL('/en');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});

test('le thème choisi est conservé', async ({ page, context }) => {
  await simulerApi(page);
  await ouvrirSession(context, 'client');
  await page.goto('/tableau-de-bord');
  test.skip((page.viewportSize()?.width ?? 0) < 768, 'Le bouton est dans la barre latérale.');
  await page.getByRole('button', { name: 'Thème système' }).click();
  await page.getByRole('button', { name: 'Thème clair' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByRole('button', { name: 'Thème sombre' })).toBeVisible();
});

test('sans session, chaque espace renvoie à sa connexion', async ({ page }) => {
  await simulerApi(page);
  await page.goto('/en/profil/securite');
  await expect(page).toHaveURL('/en/connexion?suite=%2Fprofil%2Fsecurite');
  await page.goto('/admin/administration/audit');
  await expect(page).toHaveURL('/admin/connexion?suite=%2Fadmin%2Fadministration%2Faudit');
});

test('une adresse de retour étrangère est ignorée', async ({ page, context }) => {
  await simulerApi(page, {
    'POST /v1/auth/connexion': { corps: { etape: 'terminee', compte } },
  });
  await ouvrirSession(context, 'client');
  await page.goto('/connexion?suite=//exemple.com');
  await page.getByRole('textbox', { name: 'Adresse email' }).fill('roland.r@exemple.com');
  await page.getByRole('textbox', { name: 'Mot de passe', exact: true }).fill('Kivu-2026');
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page).toHaveURL('/tableau-de-bord');
});

test('un jeton expiré est renouvelé une seule fois, sans que la page le montre', async ({ page, context }) => {
  let renouvellements = 0;
  let expire = true;
  const protege = (corps: unknown) => () => (expire ? refus(401, 'NON_AUTHENTIFIE') : { corps });
  await simulerApi(page, {
    'GET /v1/equipe/moi': protege(profil),
    'GET /v1/equipe/moi/sessions': protege({ donnees: [] }),
    'POST /v1/equipe/auth/rafraichissement': () => {
      renouvellements += 1;
      expire = false;
      return { statut: 204 };
    },
  });
  await ouvrirSession(context, 'equipe');
  await page.goto('/admin/profil');
  await expect(page.getByLabel('Nom complet')).toHaveValue('Jonas Kabila');
  await expect(page.getByRole('dialog', { name: 'Session expirée' })).toBeHidden();
  expect(renouvellements).toBe(1);
});

test('le code reçu par email se renvoie après le délai', async ({ page }) => {
  await page.clock.install();
  await simulerApi(page, { 'POST /v1/auth/connexion': { corps: etapeEmail } });
  await page.goto('/connexion');
  await page.getByRole('textbox', { name: 'Adresse email' }).fill('roland.r@exemple.com');
  await page.getByRole('textbox', { name: 'Mot de passe', exact: true }).fill('Kivu-2026');
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page.getByText('r•••••@exemple.com')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Renvoyer le code', exact: true })).toHaveCount(0);
  await page.clock.runFor(61_000);
  await expect(page.getByRole('button', { name: 'Renvoyer le code', exact: true })).toBeEnabled();
});
