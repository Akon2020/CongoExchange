import { expect, test, type Page } from '@playwright/test';
import { ouvrirSession, refus, simulerApi } from './apiSimulee';
import { demande, identite, IMAGE } from './clientsSimules';

const photo = (name: string, buffer = IMAGE) => ({ name, mimeType: 'image/png', buffer });
const choisir = (page: Page, face: string, fichier = photo(`${face.toLowerCase()}.png`)) =>
  page.getByLabel(face, { exact: true }).setInputFiles(fichier);
const imageRecue = (face: string, idFichier: string) => ({
  [`POST /v1/identite/images/${face}`]: {
    statut: 201,
    corps: { idFichier, face, typeMime: 'image/png', tailleOctets: 78, dateSuppressionPrevue: demande.dateSoumission },
  },
});

test.beforeEach(({ context }) => ouvrirSession(context, 'client'));

test('un client envoie ses documents en trois étapes', async ({ page }) => {
  let recue: unknown;
  await simulerApi(page, {
    ...imageRecue('recto', '101'),
    ...imageRecue('verso', '102'),
    ...imageRecue('selfie', '103'),
    'POST /v1/identite/demandes': ({ corps }) => {
      recue = corps;
      return { statut: 201, corps: { ...identite, etat: 'enAttente', demande } };
    },
  });
  await page.goto('/profil/identite');
  await expect(page.getByText('Identité non vérifiée')).toBeVisible();
  await expect(page.getByLabel('Nom complet')).toHaveValue('Roland Rugenge');
  await page.getByLabel('Date de naissance').fill('2999-01-01');
  await expect(page.getByText('Saisissez une date passée.')).toBeVisible();
  const continuer = page.getByRole('button', { name: 'Continuer' });
  await expect(continuer).toBeDisabled();
  await page.getByLabel('Date de naissance').fill('1995-04-18');
  await continuer.click();

  await expect(page.getByText('Formats JPG ou PNG, 5 Mo maximum.')).toBeVisible();
  await expect(continuer).toBeDisabled();
  await choisir(page, 'Recto');
  await expect(page.getByText('recto.png · 0,1 Mo')).toBeVisible();
  await choisir(page, 'Verso');
  await choisir(page, 'Selfie');
  await continuer.click();

  await expect(page.getByRole('img', { name: 'Recto' })).toBeVisible();
  await expect(page.getByText('18 avril 1995')).toBeVisible();
  await page.getByRole('button', { name: 'Envoyer mes documents' }).click();
  await expect(page.getByRole('heading', { name: 'Documents en cours de vérification' })).toBeVisible();
  await expect(page.getByText('Vérification en cours', { exact: true })).toBeVisible();
  expect(recue).toEqual({
    typeDocument: 'carteElecteur',
    codePays: 'cd',
    dateNaissance: '1995-04-18',
    fichiers: { recto: '101', verso: '102', selfie: '103' },
  });
});

test('un passeport ne demande pas de verso', async ({ page }) => {
  await simulerApi(page, { ...imageRecue('recto', '101'), ...imageRecue('selfie', '103') });
  await page.goto('/profil/identite');
  await page.getByRole('button', { name: 'Continuer' }).click();
  await page.getByRole('radio', { name: 'Passeport' }).check();
  await expect(page.getByLabel('Verso', { exact: true })).toHaveCount(0);
  await choisir(page, 'Recto');
  await choisir(page, 'Selfie');
  await expect(page.getByRole('button', { name: 'Continuer' })).toBeEnabled();
});

test('une photo refusée est expliquée, puis remplacée', async ({ page }) => {
  let essais = 0;
  await simulerApi(page, {
    'POST /v1/identite/images/recto': () =>
      essais++ === 0 ? refus(422, 'FORMAT_IMAGE_REFUSE') : (imageRecue('recto', '101')['POST /v1/identite/images/recto'] ?? {}),
  });
  await page.goto('/profil/identite');
  await page.getByRole('button', { name: 'Continuer' }).click();

  await choisir(page, 'Recto', { ...photo('contrat.pdf'), mimeType: 'application/pdf' });
  await expect(page.getByText('Choisissez une photo JPG ou PNG.')).toBeVisible();
  await choisir(page, 'Recto', photo('lourde.png', Buffer.alloc(5 * 1024 * 1024 + 1)));
  await expect(page.getByText('Photo trop lourde : 5 Mo au maximum.')).toBeVisible();
  expect(essais).toBe(0);

  await choisir(page, 'Recto');
  await expect(page.getByText('Envoyez une photo au format JPG ou PNG.')).toBeVisible();
  await choisir(page, 'Recto');
  await expect(page.getByText('recto.png · 0,1 Mo')).toBeVisible();
});

test('une vérification refusée montre son motif et se recommence', async ({ page }) => {
  const refusee = { ...demande, statut: 'refusee', motif: 'La photo du verso est floue.' } as const;
  await simulerApi(page, { 'GET /v1/identite': { corps: { ...identite, etat: 'refusee', demande: refusee } } });
  await page.goto('/profil/identite');
  await expect(page.getByText('Motif : La photo du verso est floue.')).toBeVisible();
  await page.getByRole('button', { name: 'Renvoyer mes documents' }).click();
  await expect(page.getByLabel('Nom complet')).toBeVisible();
});

test('une identité vérifiée ne propose plus rien à envoyer', async ({ page }) => {
  const validee = { ...demande, statut: 'validee', dateDecision: '2026-06-03T10:00:00.000Z' } as const;
  await simulerApi(page, { 'GET /v1/identite': { corps: { niveau: 1, etat: 'verifiee', demande: validee } } });
  await page.goto('/profil/identite');
  await expect(page.getByText('Votre identité est vérifiée depuis le 3 juin 2026.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Continuer' })).toHaveCount(0);
});
