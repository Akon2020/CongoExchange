import { expect, test } from '@playwright/test';
import { ouvrirSession, profil, profilAgent, refus, simulerApi } from './apiSimulee';
import { fiche, notes, verification } from './clientsSimules';

test.beforeEach(({ context }) => ouvrirSession(context, 'equipe'));

test('une identité se valide quand tous les contrôles sont cochés', async ({ page }) => {
  let recue: unknown;
  const decision = { statut: 'validee', examinateur: 'Jonas Kabila', dateDecision: verification.dateSoumission };
  await simulerApi(page, {
    'GET /v1/verifications-identite/31': () => ({ corps: recue ? { ...verification, ...decision } : verification }),
    'POST /v1/verifications-identite/31/decision': ({ corps }) => {
      recue = corps;
      return { corps: { ...verification, ...decision } };
    },
  });
  await page.goto('/admin/clients/verifications');
  await expect(page.getByText('26 h').filter({ visible: true })).toBeVisible();
  await page.getByRole('link', { name: /Sarah Byamungu/ }).click();
  await expect(page.getByRole('heading', { name: 'KYC · Sarah Byamungu' })).toBeVisible();

  await page.getByRole('button', { name: 'Agrandir : Recto' }).click();
  await expect(page.getByRole('dialog', { name: 'Recto' }).getByRole('img')).toBeVisible();
  await page.keyboard.press('Escape');

  const valider = page.getByRole('button', { name: "Valider l'identité" });
  await expect(valider).toBeDisabled();
  for (const controle of await page.getByRole('checkbox').all()) await controle.check();
  await valider.click();
  await expect(page.getByText(/^Par Jonas Kabila, le /)).toBeVisible();
  await expect(valider).toHaveCount(0);
  expect(recue).toEqual({
    decision: 'valider',
    controles: { documentValide: true, nomIdentique: true, visageIdentique: true, clientMajeur: true },
  });
});

test('un refus exige un motif, et dit si une autre personne a déjà décidé', async ({ page }) => {
  await simulerApi(page, {
    'POST /v1/verifications-identite/31/decision': refus(409, 'VERIFICATION_DEJA_TRAITEE'),
  });
  await page.goto('/admin/clients/verifications/31');
  await page.getByRole('button', { name: 'Refuser' }).click();
  const fenetre = page.getByRole('dialog', { name: 'Refuser' });
  await fenetre.getByRole('button', { name: 'Refuser' }).click();
  await expect(fenetre.getByText('Indiquez un motif de 3 caractères au moins.')).toBeVisible();
  await fenetre.getByLabel('Motif envoyé au client').fill('La photo du verso est floue.');
  await fenetre.getByRole('button', { name: 'Refuser' }).click();
  await expect(fenetre.getByText('Une autre personne a déjà traité cette demande.')).toBeVisible();
});

test('un rôle en lecture examine sans pouvoir décider', async ({ page }) => {
  const permissions = { 'clients.voir': 'lecture', 'kyc.voir': 'lecture' } as const;
  await simulerApi(page, { 'GET /v1/equipe/moi': { corps: { ...profil, permissions } } });
  await page.goto('/admin/clients/verifications/31');
  await expect(page.getByRole('checkbox').first()).toBeDisabled();
  await expect(page.getByRole('button', { name: "Valider l'identité" })).toHaveCount(0);
  await page.goto('/admin/clients/utilisateurs/21');
  await expect(page.getByText('Client joint par WhatsApp', { exact: false })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Suspendre' })).toHaveCount(0);
  await expect(page.getByLabel('Ajouter une note interne')).toHaveCount(0);
});

test("les clients se filtrent, et les filtres restent dans l'adresse", async ({ page }) => {
  await simulerApi(page);
  await page.goto('/admin/clients/utilisateurs');
  await expect(page.getByRole('button', { name: 'Tous · 5' })).toBeVisible();
  await page.getByRole('button', { name: 'Suspendus' }).click();
  await expect(page).toHaveURL('/admin/clients/utilisateurs?etat=suspendus');
  await expect(page.getByRole('link', { name: /David Ngoy/ })).toBeVisible();
  await expect(page.getByRole('link', { name: /Aline Mukendi/ })).toHaveCount(0);

  await page.goto('/admin/clients/utilisateurs?recherche=inconnu');
  await expect(page.getByRole('heading', { name: 'Aucun client trouvé' })).toBeVisible();
  await page.getByRole('button', { name: 'Effacer les filtres' }).click();
  await page.getByRole('link', { name: /Aline Mukendi/ }).click();
  await expect(page.getByRole('heading', { name: 'Aline Mukendi' })).toBeVisible();
});

test('la fiche montre les opérations, les soldes, les demandes et les connexions', async ({ page }) => {
  await simulerApi(page);
  await page.goto('/admin/clients/utilisateurs/21');
  await expect(page.getByRole('link', { name: 'CE-48213' })).toHaveAttribute(
    'href',
    '/admin/operations/file-de-validation/ce-48213',
  );
  await page.getByRole('tab', { name: 'Opérations' }).press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'Soldes' })).toBeFocused();
  await expect(page.getByRole('cell', { name: '12,40' })).toBeVisible();
  await page.getByRole('tab', { name: 'Identité' }).click();
  await expect(page.getByRole('link', { name: /Carte d'électeur/ })).toBeVisible();
  await page.getByRole('tab', { name: 'Connexions' }).click();
  await expect(page.getByText('Mot de passe incorrect')).toBeVisible();
});

test('un client est suspendu avec un motif, puis une note est ajoutée', async ({ page }) => {
  let statut: 'actif' | 'suspendu' = 'actif';
  let contenu = '';
  await simulerApi(page, {
    'GET /v1/clients/21': () => ({
      corps: { ...fiche, statut, motifSuspension: statut === 'suspendu' ? 'Paiements suspects' : null },
    }),
    'POST /v1/clients/21/suspension': () => {
      statut = 'suspendu';
      return { statut: 204 };
    },
    'POST /v1/clients/21/notes': ({ corps }) => {
      contenu = (corps as { contenu: string }).contenu;
      return { statut: 204 };
    },
    'GET /v1/clients/21/notes': () => ({
      corps: contenu ? { ...notes, donnees: [{ ...notes.donnees[0], idNoteInterne: '6', contenu }] } : notes,
    }),
  });
  await page.goto('/admin/clients/utilisateurs/21');
  await page.getByRole('button', { name: 'Suspendre' }).click();
  const fenetre = page.getByRole('dialog', { name: 'Suspendre' });
  await fenetre.getByLabel("Motif, écrit dans le journal d'audit").fill('Paiements suspects');
  await fenetre.getByRole('button', { name: 'Suspendre' }).click();
  await expect(page.getByText('Compte suspendu : Aline Mukendi.')).toBeVisible();
  await expect(page.getByText('Motif de la suspension : Paiements suspects')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Réactiver' })).toBeVisible();

  await page.getByLabel('Ajouter une note interne').fill('Pièces demandées par email');
  await page.getByRole('button', { name: 'Enregistrer la note' }).click();
  await expect(page.getByRole('listitem').filter({ hasText: 'Pièces demandées par email' })).toBeVisible();
  await expect(page.getByLabel('Ajouter une note interne')).toHaveValue('');
});

test('un rôle sans accès aux identités ne voit pas les demandes', async ({ page }) => {
  await simulerApi(page, { 'GET /v1/equipe/moi': { corps: profilAgent } });
  await page.goto('/admin/clients/utilisateurs/21');
  await page.getByRole('tab', { name: 'Identité' }).click();
  await expect(page.getByText('Niveau de vérification')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Demandes' })).toHaveCount(0);
  await page.goto('/admin/clients/verifications/31');
  await expect(page.getByRole('heading', { name: 'Accès non autorisé' })).toBeVisible();
});
