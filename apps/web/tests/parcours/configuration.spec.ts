import { expect, test, type Page } from '@playwright/test';
import { ouvrirSession, profil, simulerApi } from './apiSimulee';
import { creees, enAttente } from './configurationSimulee';

const ADRESSE = 'POST /v1/configuration/modifications';
const RACINE = '/v1/configuration/modifications';

test.beforeEach(({ context }) => ouvrirSession(context, 'equipe'));

/** Simule l'API et garde les demandes reçues. */
async function recevoir(page: Page, statut: 'enAttente' | 'appliquee') {
  const recues: unknown[] = [];
  await simulerApi(page, {
    [ADRESSE]: ({ corps }) => {
      recues.push(corps);
      return { statut: 201, corps: creees(statut) };
    },
  });
  return recues;
}

test('un réglage sensible est soumis avec un motif', async ({ page }) => {
  const recues = await recevoir(page, 'enAttente');
  await page.goto('/admin/configuration/regles-et-limites');
  const champ = page.getByRole('textbox', { name: 'Achat minimum', exact: true });
  await champ.fill('dix');
  await champ.blur();
  await expect(page.getByText('Saisissez un nombre.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Soumettre pour approbation' })).toBeDisabled();

  await champ.fill('20');
  await expect(page.getByText('1 modification non enregistrée')).toBeVisible();
  await page.getByRole('button', { name: 'Soumettre pour approbation' }).click();
  const fenetre = page.getByRole('dialog', { name: 'Vérifier les modifications' });
  await fenetre.getByRole('button', { name: 'Soumettre pour approbation' }).click();
  await expect(fenetre.getByText('Indiquez un motif de 3 caractères au moins.')).toBeVisible();
  expect(recues).toEqual([]);

  await fenetre.getByLabel('Motif de la modification').fill('Frais de réseau en hausse');
  await fenetre.getByRole('button', { name: 'Soumettre pour approbation' }).click();
  await expect(page.getByText(/^Modification soumise\. Elle s'appliquera après/)).toBeVisible();
  await expect(fenetre).toBeHidden();
  expect(recues).toEqual([
    {
      motif: 'Frais de réseau en hausse',
      modifications: [{ entite: 'parametres', cle: 'limites.achat.minimum', valeur: '20' }],
      creations: [],
    },
  ]);
});

test('une valeur remise à sa place ne compte plus comme une modification', async ({ page }) => {
  await simulerApi(page);
  await page.goto('/admin/configuration/parametres-generaux');
  const maintenance = page.getByRole('switch', { name: 'Mode maintenance' });
  await maintenance.click();
  await expect(page.getByText("Elles s'appliquent dès l'enregistrement.")).toBeVisible();
  await maintenance.click();
  await expect(page.getByText('modification non enregistrée')).toHaveCount(0);
});

test('un réglage qui attend une approbation est verrouillé', async ({ page }) => {
  await simulerApi(page);
  await page.goto('/admin/configuration/regles-et-limites');
  await expect(page.getByRole('textbox', { name: 'Vente minimum' })).toBeDisabled();
  await expect(page.getByText("En attente d'approbation : 10,00\u00a0USDT")).toBeVisible();
});

test('les taux se modifient dans le panneau de droite', async ({ page }) => {
  const recues = await recevoir(page, 'enAttente');
  await page.goto('/admin/configuration/taux-et-frais');
  await expect(page.getByRole('heading', { name: 'Modifier : Achat' })).toBeVisible();
  await page.getByRole('button', { name: 'Mettre à jour les taux' }).click();
  await expect(page.getByLabel('1 USD en franc congolais')).toBeDisabled();
  await page.getByLabel("1 USD en franc CFA (Afrique centrale)").fill('605,5');
  await page.getByLabel('Motif de la modification').fill('Taux du marché');
  await page.getByRole('button', { name: 'Soumettre pour approbation' }).click();
  await expect(page.getByText(/^Modification soumise/)).toBeVisible();
  expect(recues).toEqual([
    {
      motif: 'Taux du marché',
      modifications: [{ entite: 'devises', idEntite: '3', valeurs: { unitesParUsd: '605.5' } }],
      creations: [],
    },
  ]);
});

test("une demande est approuvée par une autre personne que celle qui l'a faite", async ({ page }) => {
  let traitee = false;
  await simulerApi(page, {
    [`POST ${RACINE}/31/approbation`]: () => {
      traitee = true;
      return { corps: { ...enAttente[0], statut: 'appliquee' } };
    },
    [`GET ${RACINE}`]: () => ({ corps: { donnees: traitee ? enAttente.slice(1) : enAttente, curseurSuivant: null } }),
  });
  await page.goto('/admin/configuration/modifications');
  await expect(page.getByRole('heading', { name: "En attente d'approbation (2)" })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Annuler ma demande' })).toHaveCount(1);
  await page.getByRole('button', { name: 'Approuver' }).click();
  await expect(page.getByText('Modification approuvée et appliquée : Vente minimum.')).toBeVisible();
  await expect(page.getByRole('heading', { name: "En attente d'approbation (1)" })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Approuver' })).toHaveCount(0);
});

test('un rôle en lecture voit les réglages sans pouvoir les changer', async ({ page }) => {
  await simulerApi(page, {
    'GET /v1/equipe/moi': { corps: { ...profil, permissions: { 'configuration.voir': 'lecture' } } },
  });
  await page.goto('/admin/configuration/parametres-generaux');
  await expect(page.getByRole('switch', { name: 'Mode maintenance' })).toBeDisabled();
  await page.goto('/admin/configuration/taux-et-frais');
  await expect(page.getByRole('heading', { name: 'Grille de frais' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Modifier : Achat' })).toHaveCount(0);
  await page.goto('/admin/finance/moyens-de-paiement');
  await expect(page.getByRole('heading', { name: 'Accès non autorisé' })).toBeVisible();
});

test('la maintenance est annoncée sur le site', async ({ page }) => {
  const annoncer = (parametres: Record<string, unknown>) =>
    simulerApi(page, {
      'GET /v1/config/public': { corps: { parametres, versionsMobiles: { android: null, ios: null } } },
    });
  const dans = (heures: number) => new Date(Date.now() + heures * 3_600_000).toISOString();
  await annoncer({ 'maintenance.debut': dans(48), 'maintenance.fin': dans(48) });
  await page.goto('/');
  await expect(page.getByText(/^Maintenance prévue .*Les opérations seront suspendues\.$/)).toBeVisible();
  await page.unrouteAll();
  await annoncer({ 'maintenance.active': true, 'maintenance.message': 'Retour vers 4 h.' });
  await page.goto('/connexion');
  await expect(page.getByText('Retour vers 4 h.')).toBeVisible();
});
