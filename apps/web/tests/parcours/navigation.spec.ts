import { expect, test } from '@playwright/test';

test("l'espace client adapte sa navigation au format", async ({ page }) => {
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

test('« Échanger » propose six opérations et rend le focus à la fermeture', async ({ page }) => {
  await page.goto('/tableau-de-bord');
  const bouton = page.getByRole('button', { name: 'Échanger' });
  await bouton.click();
  const feuille = page.getByRole('dialog', { name: 'Que voulez-vous faire ?' });
  await expect(feuille.getByRole('link')).toHaveCount(6);
  await page.keyboard.press('Escape');
  await expect(feuille).toBeHidden();
  await expect(bouton).toBeFocused();
});

test('le menu du back-office ouvre un seul groupe à la fois', async ({ page }) => {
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

test('le thème choisi est conservé', async ({ page }) => {
  await page.goto('/tableau-de-bord');
  test.skip((page.viewportSize()?.width ?? 0) < 768, 'Le réglage mobile est dans le profil (phase 2).');
  await page.getByRole('button', { name: 'Thème système' }).click();
  await page.getByRole('button', { name: 'Thème clair' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByRole('button', { name: 'Thème sombre' })).toBeVisible();
});
