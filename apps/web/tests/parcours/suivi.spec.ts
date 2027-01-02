import { expect, test } from '@playwright/test';
import { ouvrirSession, profil, profilAgent, refus, simulerApi } from './apiSimulee';
import {
  achat,
  envoiBloque,
  etapeSuivi,
  GRACE,
  JONAS,
  retrait,
  retraitAEnvoyer,
  retraitValideUneFois,
  vente,
  type Ordre,
} from './suiviSimule';

const FILE = '/admin/operations/file-de-validation';
const TXID = 'a1b2c3d4'.repeat(8);

test.beforeEach(({ context }) => ouvrirSession(context, 'equipe'));

test("la file se filtre, et les filtres restent dans l'adresse", async ({ page }) => {
  await simulerApi(page);
  await page.goto(FILE);
  await expect(page.getByText('-3 min par rapport à hier')).toBeVisible();
  await expect(page.getByRole('button', { name: 'À traiter · 12' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('34 min').filter({ visible: true })).toBeVisible();

  await page.getByLabel('Type').selectOption('vente');
  await expect(page).toHaveURL(`${FILE}?type=vente`);
  await expect(page.getByRole('link', { name: /CE-48213/ })).toHaveCount(0);
  await expect(page.getByRole('link', { name: /CE-48214/ })).toBeVisible();

  await page.goto(`${FILE}?recherche=inconnu`);
  await expect(page.getByRole('heading', { name: 'Aucun ordre trouvé' })).toBeVisible();
  await page.getByRole('button', { name: 'Effacer les filtres' }).click();
  await page.getByRole('link', { name: /CE-48213/ }).click();
  await expect(page.getByRole('heading', { name: 'Achat de 50,00 USDT' })).toBeVisible();
});

test('une file vide mène aux ordres traités', async ({ page }) => {
  await simulerApi(page, { 'GET /v1/ordres': { corps: { donnees: [], curseurSuivant: null } } });
  await page.goto(FILE);
  await expect(page.getByRole('heading', { name: 'Tout est traité' })).toBeVisible();
  await page.getByRole('button', { name: "Voir les ordres traités aujourd'hui" }).click();
  await expect(page.getByRole('heading', { name: "Aucun ordre traité aujourd'hui" })).toBeVisible();
});

test('un achat est pris en charge, contrôlé, puis validé', async ({ page }) => {
  let ordre: Ordre = achat;
  let recue: unknown;
  await simulerApi(page, {
    'GET /v1/ordres/CE-48213': () => ({ corps: ordre }),
    'POST /v1/ordres/CE-48213/prise-en-charge': () => {
      const prise = etapeSuivi('enVerification', 0, { auteur: 'membre', membre: JONAS.nom });
      ordre = { ...ordre, statut: 'enVerification', assigneA: JONAS, etapes: [...ordre.etapes, prise] };
      return { corps: ordre };
    },
    'POST /v1/ordres/CE-48213/controles': ({ corps }) => {
      const { controles } = corps as { controles: Record<string, boolean> };
      ordre = {
        ...ordre,
        controles: ordre.controles.map((c) => ({ ...c, estValide: controles[c.code] ?? c.estValide })),
      };
      return { corps: ordre };
    },
    'POST /v1/ordres/CE-48213/validation': ({ corps }) => {
      recue = corps;
      ordre = {
        ...ordre,
        statut: 'termine',
        dateFin: ordre.dateArrivee,
        etapes: [...ordre.etapes, etapeSuivi('termine', 0)],
      };
      return { corps: ordre };
    },
  });
  await page.goto(`${FILE}/ce-48213`);
  await page.getByRole('button', { name: 'Agrandir : Preuve de paiement déclarée' }).click();
  await expect(page.getByRole('dialog', { name: 'Preuve de paiement déclarée' }).getByRole('img')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('checkbox').first()).toBeDisabled();

  await page.getByRole('button', { name: 'Prendre en charge' }).click();
  await expect(page.getByText('Assigné à Jonas K.')).toBeVisible();
  const valider = page.getByRole('button', { name: 'Valider, USDT envoyés' });
  for (const controle of await page.getByRole('checkbox').all()) await controle.check();
  await expect(valider).toBeDisabled();
  await page.getByLabel("TXID de l'envoi").fill(TXID);
  await valider.click();
  await expect(page.getByText('USDT envoyés', { exact: true })).toBeVisible();
  await expect(page.getByRole('checkbox')).toHaveCount(0);
  expect(recue).toEqual({ idTransaction: 'MP260603.0915', txid: TXID });
});

test("une vente ne montre le numéro complet qu'à son responsable, qui la paie", async ({ page }) => {
  let ordre: Ordre = { ...vente, assigneA: GRACE };
  let recue: unknown;
  await simulerApi(page, {
    'GET /v1/ordres/CE-48214': () => ({ corps: ordre }),
    'POST /v1/ordres/CE-48214/prise-en-charge': ({ corps }) => {
      expect(corps).toEqual({ reprendre: true });
      ordre = { ...ordre, assigneA: JONAS, controles: ordre.controles.map((c) => ({ ...c, estValide: true })) };
      return { corps: ordre };
    },
    'POST /v1/ordres/CE-48214/validation': ({ corps }) => {
      recue = corps;
      return refus(409, 'PAIEMENT_DEJA_UTILISE');
    },
  });
  await page.goto(`${FILE}/ce-48214`);
  await expect(page.getByText('Cet ordre est traité par Grâce M.')).toBeVisible();
  await expect(page.getByText('+243 97 000 0412', { exact: false })).toHaveCount(0);
  await page.getByRole('button', { name: "Reprendre l'ordre" }).click();
  await page
    .getByRole('dialog', { name: "Reprendre l'ordre" })
    .getByRole('button', { name: "Reprendre l'ordre" })
    .click();
  await expect(page.getByText('+243 97 000 0412 · Jean Bahati')).toBeVisible();

  await page.getByLabel('ID de la transaction Mobile Money').fill('MP2606.1');
  await page.getByRole('button', { name: 'Marquer comme payé' }).click();
  await expect(page.getByText('Cet identifiant a déjà servi', { exact: false })).toBeVisible();
  expect(recue).toEqual({ idTransaction: 'MP2606.1', txid: vente.txid });
});

test('un rejet exige un motif, et un message pour un autre motif', async ({ page }) => {
  let recue: unknown;
  const ordre: Ordre = { ...achat, statut: 'enVerification', assigneA: JONAS };
  const rejete: Ordre = { ...ordre, statut: 'echoue', motifEchec: 'Reçu 50 USD au lieu de 52,50 USD' };
  await simulerApi(page, {
    'GET /v1/ordres/CE-48213': () => ({ corps: recue ? rejete : ordre }),
    'POST /v1/ordres/CE-48213/rejet': ({ corps }) => {
      recue = corps;
      return { corps: rejete };
    },
  });
  await page.goto(`${FILE}/ce-48213`);
  await page.getByRole('button', { name: 'Rejeter' }).click();
  const fenetre = page.getByRole('dialog', { name: "Rejeter l'ordre CE-48213" });
  await fenetre.getByRole('button', { name: 'Confirmer le rejet' }).click();
  await expect(fenetre.getByText('Choisissez un motif.')).toBeVisible();
  await fenetre.getByLabel('Autre motif').check();
  await expect(fenetre.getByText('Expliquez ce motif au client', { exact: false })).toBeVisible();
  await fenetre.getByLabel('Montant différent du montant attendu').check();
  await fenetre.getByLabel('Message au client').fill('Reçu 50 USD au lieu de 52,50 USD');
  await fenetre.getByRole('button', { name: 'Confirmer le rejet' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Reçu 50 USD au lieu de 52,50 USD' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Rejeter' })).toHaveCount(0);
  expect(recue).toEqual({ motif: 'montantDifferent', message: 'Reçu 50 USD au lieu de 52,50 USD' });
});

test('une précision est demandée au client', async ({ page }) => {
  let ordre: Ordre = { ...vente, doublons: ['CE-48100'] };
  await simulerApi(page, {
    'GET /v1/ordres/CE-48214': () => ({ corps: ordre }),
    'POST /v1/ordres/CE-48214/precision': ({ corps }) => {
      const commentaire = (corps as { message: string }).message;
      const message = etapeSuivi('enVerification', 0, { auteur: 'membre', membre: JONAS.nom, commentaire });
      ordre = { ...ordre, etapes: [...ordre.etapes, message] };
      return { corps: ordre };
    },
  });
  await page.goto(`${FILE}/ce-48214`);
  await expect(page.getByRole('link', { name: 'CE-48100' })).toBeVisible();
  await page.getByRole('button', { name: 'Demander une précision' }).click();
  const fenetre = page.getByRole('dialog', { name: 'Demander une précision' });
  await fenetre.getByLabel('Message au client').fill('Quel est le nom du titulaire ?');
  await fenetre.getByRole('button', { name: 'Envoyer au client' }).click();
  await expect(page.getByText('Précision demandée')).toBeVisible();
  await expect(page.getByText('Quel est le nom du titulaire ?', { exact: false })).toBeVisible();
});

test('un retrait reçoit deux validations de deux personnes, puis son TXID', async ({ page }) => {
  let courant = retrait;
  let envoye = retraitAEnvoyer;
  await simulerApi(page, {
    'GET /v1/retraits/CE-48199': () => ({ corps: courant }),
    'POST /v1/retraits/CE-48199/validation': () => {
      courant = { ...courant, validations: [{ ...JONAS, date: retrait.dateCreation }] };
      return { corps: courant };
    },
    'GET /v1/retraits/CE-48190': () => ({ corps: envoye }),
    'POST /v1/retraits/CE-48190/diffusion': ({ corps }) => {
      envoye = { ...envoye, statut: 'termine', txid: (corps as { txid: string }).txid };
      return { corps: envoye };
    },
  });
  await page.goto('/admin/operations/retraits');
  await expect(page.getByText('Au-delà de 1 000 USDT', { exact: false })).toBeVisible();
  await page.getByRole('button', { name: /CE-48199/ }).click();
  const premier = page.getByRole('dialog', { name: 'Retrait CE-48199' });
  await premier.getByRole('button', { name: 'Donner la première validation' }).click();
  await expect(premier.getByText('La seconde revient à une autre personne.', { exact: false })).toBeVisible();
  await expect(premier.getByRole('button', { name: /validation/ })).toHaveCount(0);
  await premier.getByRole('button', { name: 'Fermer' }).click();

  await page.getByRole('button', { name: 'À envoyer · 1' }).click();
  await page.getByRole('button', { name: /CE-48190/ }).click();
  const second = page.getByRole('dialog', { name: 'Retrait CE-48190' });
  await second.getByLabel("TXID de l'envoi").fill(TXID);
  await second.getByRole('button', { name: "Confirmer l'envoi" }).click();
  await expect(second.getByText('Terminé', { exact: true })).toBeVisible();
  await expect(second.getByLabel("TXID de l'envoi")).toHaveCount(0);
});

test('un agent de validation ne donne pas la seconde validation', async ({ page }) => {
  const permissions = { 'retraits.voir': 'complet', 'retraits.validerNiveau1': 'complet' } as const;
  await simulerApi(page, { 'GET /v1/equipe/moi': { corps: { ...profilAgent, idMembre: '9', permissions } } });
  await page.goto('/admin/operations/retraits');
  await page.getByRole('button', { name: /CE-48201/ }).click();
  const fenetre = page.getByRole('dialog', { name: 'Retrait CE-48201' });
  await expect(fenetre.getByText(retraitValideUneFois.adresse)).toBeVisible();
  await expect(fenetre.getByRole('button', { name: /validation/ })).toHaveCount(0);
  await expect(fenetre.getByRole('button', { name: 'Rejeter' })).toBeVisible();
});

test('un envoi bloqué est refusé avec un message, ou débloqué', async ({ page }) => {
  let recue: unknown;
  let envoi = envoiBloque;
  await simulerApi(page, {
    'GET /v1/envois/CE-48236': () => ({ corps: envoi }),
    'POST /v1/envois/CE-48236/refus': ({ corps }) => {
      recue = corps;
      return refus(409, 'ETAPE_REFUSEE');
    },
    'POST /v1/envois/CE-48236/deblocage': () => {
      envoi = { ...envoiBloque, estBloque: false, statut: 'termine' };
      return { corps: envoi };
    },
  });
  await page.goto('/admin/operations/transferts?vue=bloques');
  await expect(page.getByText('Au-delà de 300 USDT')).toBeVisible();
  await page.getByRole('button', { name: /CE-48236|500,00/ }).click();
  const fenetre = page.getByRole('dialog', { name: 'Transfert CE-48236' });
  await expect(fenetre.getByText('Pour le loyer')).toBeVisible();
  await fenetre.getByRole('button', { name: 'Refuser' }).click();
  await fenetre.getByLabel('Message au client').fill('Envoi non justifié');
  await fenetre.getByRole('button', { name: 'Confirmer le rejet' }).click();
  await expect(fenetre.getByRole('alert')).toBeVisible();
  expect(recue).toEqual({ motif: 'autre', message: 'Envoi non justifié' });
  await fenetre.getByRole('button', { name: 'Annuler' }).click();
  await fenetre.getByRole('button', { name: "Débloquer l'envoi" }).click();
  await expect(fenetre.getByRole('button', { name: "Débloquer l'envoi" })).toHaveCount(0);
});

test('un rôle en lecture voit les ordres sans agir ni ouvrir la capture', async ({ page }) => {
  const permissions = { 'ordres.voir': 'lecture', 'retraits.voir': 'lecture' } as const;
  await simulerApi(page, { 'GET /v1/equipe/moi': { corps: { ...profil, permissions } } });
  await page.goto(`${FILE}/ce-48213`);
  await expect(page.getByText('Capture réservée aux agents de validation')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Prendre en charge' })).toHaveCount(0);
  await page.goto('/admin/operations/transferts');
  await expect(page.getByRole('heading', { name: 'Accès non autorisé' })).toBeVisible();
});

test("les pages d'opérations tiennent dans la largeur de l'écran", async ({ page }) => {
  await simulerApi(page);
  for (const adresse of [
    FILE,
    `${FILE}/ce-48213`,
    `${FILE}/ce-48214`,
    '/admin/operations/retraits',
    '/admin/operations/transferts',
  ]) {
    await page.goto(adresse);
    await expect(
      page
        .getByText(/Mukendi|Bahati|CE-48199/)
        .filter({ visible: true })
        .first(),
    ).toBeVisible();
    const deborde = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(deborde, adresse).toBe(false);
  }
});
