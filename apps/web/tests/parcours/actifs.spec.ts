import { expect, test } from '@playwright/test';
import { marches, OPERATIONS, portefeuille } from './actifsSimules';
import { compte, ouvrirSession, refus, simulerApi } from './apiSimulee';

test.beforeEach(({ context }) => ouvrirSession(context, 'client'));

const sansSolde = {
  ...portefeuille,
  ...{ valeurTotale: '0', variation24h: '0' },
  actifs: portefeuille.actifs.map((actif) => ({ ...actif, disponible: '0', enAttente: '0', valeur: '0' })),
};

test('un nouveau client voit par où commencer', async ({ page }) => {
  await simulerApi(page, {
    'GET /v1/compte': { corps: { ...compte, niveauVerification: 0 } },
    'GET /v1/portefeuille': { corps: sansSolde },
    'GET /v1/operations': { corps: { donnees: [], total: 0, curseurSuivant: null } },
  });
  await page.goto('/tableau-de-bord');
  await expect(page.getByRole('heading', { name: 'Bienvenue, Roland' })).toBeVisible();
  await expect(page.getByText('0 sur 3')).toBeVisible();
  await expect(page.getByText('À partir de 10 USD avec Mobile Money.')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Acheter des USDT' })).toHaveAttribute('href', '/acheter?crypto=USDT');
});

test('un achat à payer est annoncé, sauf si son délai est passé', async ({ page }) => {
  const dans = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();
  for (const [minutes, nombre] of [
    [14, 1],
    [-1, 0],
  ] as const) {
    await page.unrouteAll();
    await simulerApi(page, {
      'GET /v1/operations': {
        corps: {
          donnees: [{ ...OPERATIONS[0], statut: 'enAttentePaiement', dateExpiration: dans(minutes) }],
          ...{ total: 1, curseurSuivant: null },
        },
      },
    });
    await page.goto('/tableau-de-bord');
    await expect(page.getByRole('heading', { name: 'Activité récente' })).toBeVisible();
    await expect(page.locator('main .animate-pulse')).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Payer' })).toHaveCount(nombre);
  }
});

test('les soldes se cachent et le restent', async ({ page }) => {
  await simulerApi(page);
  await page.goto('/portefeuille');
  await expect(page.getByText('≈ 240\u202f000\u00a0FC')).toBeVisible();
  await page.getByRole('button', { name: 'Masquer les soldes', exact: true }).click();
  await expect(page.getByText('≈ ••••')).toBeVisible();
  await page.goto('/tableau-de-bord');
  await expect(page.getByText('≈ ••••')).toBeVisible();
  await expect(page.getByText('240\u202f000')).toHaveCount(0);
});

test("la devise d'affichage s'enregistre dans les préférences", async ({ page }) => {
  let codeDevise = 'USD';
  await simulerApi(page, {
    'GET /v1/portefeuille': () => ({
      corps: codeDevise === 'USD' ? portefeuille : { ...portefeuille, codeDevise, valeurTotale: '240000' },
    }),
    'PATCH /v1/compte/preferences': ({ corps }) => {
      ({ codeDeviseAffichage: codeDevise } = corps as { codeDeviseAffichage: string });
      return { corps: { ...compte, codeDeviseAffichage: codeDevise } };
    },
  });
  await page.goto('/portefeuille');
  const choix = page.getByRole('combobox', { name: "Devise d'affichage" });
  // Une devise sans taux n'est pas proposée.
  await expect(choix.getByRole('option')).toHaveText(['USD', 'CDF']);
  await choix.selectOption('CDF');
  await expect(page.getByText('240\u202f000', { exact: true })).toBeVisible();
  await expect(choix).toHaveValue('CDF');
});

test('les marchés se filtrent, et une crypto sans opération est seulement suivie', async ({ page }) => {
  await simulerApi(page);
  await page.goto('/marches');
  const lignes = page.locator('main ul:visible > li, main tbody:visible > tr');
  await expect(lignes).toHaveCount(6);
  await expect(page.getByText(/^Mis à jour/)).toBeVisible();
  await page.getByRole('button', { name: 'Favoris', exact: true }).click();
  await expect(lignes).toHaveCount(2);
  await page.getByRole('button', { name: 'Hausses' }).click();
  await expect(lignes).toHaveText([/Ethereum/, /Tron/]);
});

test("l'étoile ajoute un favori et revient en arrière si l'API refuse", async ({ page }) => {
  await simulerApi(page, {
    'GET /v1/marches/ETH': { corps: { ...marches.donnees[1], capitalisationUsd: null, rangCapitalisation: null, plusHaut24hUsd: null, plusBas24hUsd: null } },
    'GET /v1/favoris': { corps: { donnees: [] } },
    'PUT /v1/favoris/ETH': refus(503, 'SERVICE_INDISPONIBLE'),
  });
  await page.goto('/marches/eth');
  const etoile = page.getByRole('button', { name: 'Ethereum dans vos favoris' });
  await expect(etoile).toBeEnabled();
  const refuse = page.waitForResponse((reponse) => reponse.request().method() === 'PUT');
  await etoile.click();
  await refuse;
  await expect(etoile).toHaveAttribute('aria-pressed', 'false');
});

test("le graphique suit la période et le dit s'il manque de cours", async ({ page }) => {
  await simulerApi(page, {
    'GET /v1/marches/ETH/historique': ({ adresse }) => ({
      corps: {
        donnees:
          adresse.searchParams.get('periode') === '1a'
            ? []
            : [
                { date: '2026-12-01T00:00:00.000Z', prixUsd: '1400' },
                { date: '2026-12-02T00:00:00.000Z', prixUsd: '1428.8' },
              ],
      },
    }),
  });
  await page.goto('/marches/eth');
  await expect(page.getByRole('img', { name: /^Cours de Ethereum : 1\s400,00/ })).toBeVisible();
  await page.getByRole('button', { name: '1 A' }).click();
  await expect(page.getByRole('heading', { name: 'Pas encore de graphique' })).toBeVisible();
});

test("l'activité se filtre, et ses filtres restent dans l'adresse", async ({ page }) => {
  await simulerApi(page);
  await page.goto('/activite');
  await expect(page.getByText('10 opérations sur 24')).toBeVisible();
  await page.getByRole('button', { name: 'Page suivante' }).click();
  await expect(page.getByText('Page 2 sur 3')).toBeVisible();

  await page.getByRole('button', { name: 'Achats' }).click();
  await expect(page.getByText('3 opérations sur 3')).toBeVisible();
  await page.getByRole('combobox', { name: 'Statut' }).selectOption('Échouées');
  await expect(page).toHaveURL('/activite?type=achats&statut=echouees');
  await expect(page.getByText('1 opération sur 1')).toBeVisible();
  await page.getByRole('link', { name: /Achat BTC/ }).click();
  await expect(page).toHaveURL(/\/activite\/ce-\d+$/);
  // La liste quittée reste montée, cachée, pour un retour immédiat.
  await expect(page.getByText('Paiement non reçu').filter({ visible: true })).toBeVisible();
  await page.goBack();
  await expect(page.getByText('1 opération sur 1')).toBeVisible();

  await page.getByRole('button', { name: 'Envois' }).click();
  await expect(page.getByRole('heading', { name: 'Aucune opération trouvée' })).toBeVisible();
  await page.getByRole('button', { name: 'Effacer les filtres' }).click();
  await expect(page.getByText('10 opérations sur 24')).toBeVisible();
});

test("la recherche trouve une crypto par son nom et une opération par sa référence", async ({ page }) => {
  await simulerApi(page);
  await page.goto('/activite?recherche=bitcoin');
  await expect(page.getByText('1 opération sur 1')).toBeVisible();
  await page.goto('/activite?recherche=ce-482');
  await expect(page.getByText('1 opération sur 1')).toBeVisible();
  await page.getByRole('button', { name: 'Retirer la recherche ce-482' }).click();
  await expect(page.getByText('10 opérations sur 24')).toBeVisible();
});

test("une opération en cours montre l'étape suivante", async ({ page }) => {
  await simulerApi(page);
  await page.goto('/activite/ce-48213');
  await expect(page.getByRole('listitem').filter({ hasText: 'En vérification' })).toHaveAttribute('aria-current', 'step');
  await expect(page.getByRole('listitem').filter({ hasText: 'USDT envoyés' })).toBeVisible();
  await expect(page.getByText('52,50\u00a0USD', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: "Contacter l'assistance" })).toHaveAttribute('href', /wa\.me\/\d+$/);
});

test('une opération inconnue est signalée en clair', async ({ page }) => {
  await simulerApi(page);
  await page.goto('/activite/ce-00000');
  await expect(page.getByText("Cet élément n'existe plus.")).toBeVisible();
});
