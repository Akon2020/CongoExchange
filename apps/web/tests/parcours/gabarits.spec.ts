import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const PAGES = ['/', '/en', '/connexion', '/tableau-de-bord', '/admin', '/composants', '/adresse-inconnue'];

for (const chemin of PAGES) {
  test(`${chemin} : accessible, sans débordement ni erreur`, async ({ page }) => {
    const erreurs: string[] = [];
    page.on('pageerror', (erreur) => erreurs.push(erreur.message));

    const reponse = await page.goto(chemin);
    expect(reponse?.status()).toBe(chemin === '/adresse-inconnue' ? 404 : 200);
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
    expect(erreurs).toEqual([]);
  });
}
