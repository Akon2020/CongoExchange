import { expect, test, type Page } from '@playwright/test';
import { etape, ilYA, portefeuille } from './actifsSimules';
import { compte, ouvrirSession, refus, simulerApi, type Reponses } from './apiSimulee';
import { compteMobileMoney, COMPTES, coter, EN_COURS, type Operation } from './echangesSimules';

const ADRESSE = 'TQn9Y2khEsLJW1ChVWFMSMeRDow5Kx7LpD';
const IMAGE = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

test.beforeEach(({ context }) => ouvrirSession(context, 'client'));

/** Garde l'état d'une opération : une action la change, la lecture suivante le montre. */
function suivre(depart: Operation, actions: Record<string, (corps: unknown) => Partial<Operation>>) {
  let courante = depart;
  const chemin = `/v1/operations/${depart.reference}`;
  const envois: [string, unknown][] = [];
  const reponses: Reponses = { [`GET ${chemin}`]: () => ({ corps: courante }) };
  for (const [action, changer] of Object.entries(actions)) {
    reponses[`POST ${chemin}/${action}`] = ({ corps }) => {
      envois.push([action, corps]);
      courante = { ...courante, ...changer(corps) };
      return { corps: courante };
    };
  }
  return { reponses, envois };
}

const montant = (page: Page, libelle: string) => page.getByRole('textbox', { name: libelle, exact: true });

test('un achat va du montant au paiement déclaré', async ({ page }) => {
  const creations: { corps: unknown; cle: string | null }[] = [];
  const achat = { ...EN_COURS.achat, dateExpiration: ilYA(-14.7) };
  const { reponses, envois } = suivre(achat, {
    preuve: () => ({ paiement: { ...EN_COURS.achat.paiement!, preuveEnvoyee: true } }),
    paiement: () => ({
      statut: 'paiementDeclare',
      etapes: [etape('initie', 2), etape('enAttentePaiement', 2), etape('paiementDeclare', 0)],
    }),
  });
  await simulerApi(page, {
    ...reponses,
    'POST /v1/operations/achats': ({ corps, cle }) => {
      creations.push({ corps, cle });
      return { statut: 201, corps: achat };
    },
  });
  await page.goto('/acheter?crypto=USDT');
  await expect(page.getByText('Minimum 10 USD')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Continuer' })).toBeDisabled();
  await montant(page, 'Vous payez').fill('50');
  await expect(page.getByText('52,50\u00a0USD')).toBeVisible();
  await expect(page.getByText('Frais de service (5\u00a0%)')).toBeVisible();
  await expect(page.getByRole('radio', { name: /Airtel Money/ })).toBeChecked();
  await page.getByRole('button', { name: 'Continuer' }).click();

  await expect(page.getByText('Airtel Money · +243 •••• 412')).toBeVisible();
  await page.getByRole('button', { name: 'Confirmer et payer' }).click();

  await expect(page).toHaveURL(/\/activite\/ce-48300$/);
  expect(creations).toHaveLength(1);
  expect(creations[0]?.cle).toMatch(/^[\w-]{16,64}$/);
  expect(creations[0]?.corps).toEqual({
    ...{ symbole: 'USDT', montantFiat: '50', idCompteMobileMoney: '1' },
    attendu: { montantTotal: '52.5', montantRecu: '50' },
  });
  await expect(page.getByRole('heading', { name: 'Achat de 50,00 USDT' })).toBeVisible();
  await expect(page.getByRole('timer')).toContainText(/14:\d\d/);
  await expect(page.getByText('Composez *501#, puis envoyez 52,50 USD au +243 99 000 0210.')).toBeVisible();

  await page.getByRole('button', { name: "J'ai payé" }).click();
  const feuille = page.getByRole('dialog', { name: 'Déclarer mon paiement' });
  await feuille.getByRole('textbox').fill('PP240603.0912.A1');
  await feuille
    .getByLabel('Capture du paiement (facultatif)')
    .setInputFiles({ name: 'recu.png', mimeType: 'image/png', buffer: IMAGE });
  await expect(feuille.getByText(/recu\.png/)).toBeVisible();
  await feuille.getByRole('button', { name: 'Confirmer le paiement' }).click();
  await expect(page.getByRole('heading', { name: 'Paiement en cours de vérification' })).toBeVisible();
  await expect(feuille).toBeHidden();
  expect(envois.map(([action]) => action)).toEqual(['preuve', 'paiement']);
  expect(envois[1]?.[1]).toEqual({ idTransaction: 'PP240603.0912.A1' });
});

test('après une coupure, la même demande garde sa clé', async ({ page }) => {
  const cles: (string | null)[] = [];
  await simulerApi(page, {
    'POST /v1/operations/achats': ({ cle }) => {
      cles.push(cle);
      return cles.length === 1 ? refus(503, 'SERVICE_INDISPONIBLE') : { statut: 201, corps: EN_COURS.achat };
    },
  });
  await page.goto('/acheter');
  await montant(page, 'Vous payez').fill('50');
  await page.getByRole('button', { name: 'Continuer' }).click();
  const payer = page.getByRole('button', { name: 'Confirmer et payer' });
  await payer.click();
  await expect(page.getByText('Le service est momentanément indisponible.')).toBeVisible();
  await payer.click();
  await expect(page).toHaveURL(/ce-48300$/);
  expect(cles).toHaveLength(2);
  expect(cles[0]).toBe(cles[1]);
});

test("la commande créée ne s'envoie plus pendant l'ouverture de sa page", async ({ page }) => {
  let creations = 0;
  const { reponses } = suivre({ ...EN_COURS.achat, dateExpiration: ilYA(-14.7) }, {});
  await simulerApi(page, {
    ...reponses,
    'POST /v1/operations/achats': () => {
      creations += 1;
      return { statut: 201, corps: EN_COURS.achat };
    },
  });
  // La page de suivi ne répond que lorsque le test le demande.
  let ouvrir = () => {};
  const attente = new Promise<void>((suite) => (ouvrir = suite));
  await page.route(/\/activite\/ce-48300/, async (route) => {
    await attente;
    await route.continue();
  });
  await page.goto('/acheter?crypto=USDT');
  await montant(page, 'Vous payez').fill('50');
  await page.getByRole('button', { name: 'Continuer' }).click();
  const creee = page.waitForResponse((reponse) => reponse.url().endsWith('/v1/operations/achats'));
  const confirmer = page.getByRole('button', { name: 'Confirmer et payer' });
  await confirmer.click();
  await (await creee).finished();
  await page.waitForTimeout(500);
  await confirmer.click({ force: true });
  await expect(confirmer).toBeDisabled();
  ouvrir();
  await expect(page).toHaveURL(/\/activite\/ce-48300$/);
  expect(creations).toBe(1);
});

test('un cours qui a changé demande de confirmer les nouveaux montants', async ({ page }) => {
  let releves = 0;
  await simulerApi(page, {
    'GET /v1/cotations': (requete) => {
      releves += 1;
      const { corps } = coter(requete);
      return { corps: releves === 1 ? corps : { ...corps, montantFrais: '3', montantTotal: '53' } };
    },
    'POST /v1/operations/achats': refus(409, 'COTATION_MODIFIEE'),
  });
  await page.goto('/acheter');
  await montant(page, 'Vous payez').fill('50');
  await page.getByRole('button', { name: 'Continuer' }).click();
  await expect(page.getByText('52,50\u00a0USD')).toBeVisible();
  await page.getByRole('button', { name: 'Confirmer et payer' }).click();
  await expect(page.getByText('Vérifiez les nouveaux montants, puis confirmez.', { exact: false })).toBeVisible();
  await expect(page.getByText('53,00\u00a0USD')).toBeVisible();
});

test("une adresse externe se vérifie avant l'achat", async ({ page }) => {
  await simulerApi(page);
  await page.goto('/acheter');
  await montant(page, 'Vous payez').fill('50');
  await page.getByRole('button', { name: 'Changer', exact: true }).click();
  const feuille = page.getByRole('dialog', { name: 'Adresse de réception' });
  await feuille.getByRole('radio', { name: 'Une autre adresse' }).check();
  await feuille.getByRole('textbox').fill('0x52908400098527886E0F7030069857D2E4169EE7');
  await expect(feuille.getByText("Cette adresse n'est pas une adresse TRC20 valide.")).toBeVisible();
  await expect(feuille.getByRole('button', { name: 'Utiliser cette adresse' })).toBeDisabled();
  await feuille.getByRole('textbox').fill(ADRESSE);
  await feuille.getByRole('button', { name: 'Utiliser cette adresse' }).click();
  await page.getByRole('button', { name: 'Continuer' }).click();
  const payer = page.getByRole('button', { name: 'Confirmer et payer' });
  await expect(payer).toBeDisabled();
  await page.getByRole('checkbox').check();
  await expect(payer).toBeEnabled();
});

test("un refus de l'API s'écrit sous le montant", async ({ page }) => {
  await simulerApi(page, {
    'GET /v1/cotations': refus(422, 'MONTANT_TROP_FAIBLE', { minimum: '10', unite: 'USD' }),
  });
  await page.goto('/acheter');
  await montant(page, 'Vous payez').fill('5');
  await expect(page.getByText('Le minimum est de 10 USD.')).toBeVisible();
  await montant(page, 'Vous payez').fill('5a');
  await expect(page.getByText('Saisissez un montant valide.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Continuer' })).toBeDisabled();
});

test("une commande à payer ne s'annule pas sans confirmation", async ({ page }) => {
  const { reponses, envois } = suivre(EN_COURS.achat, {
    annulation: () => ({ statut: 'annule', etapes: [etape('initie', 2), etape('annule', 0)], motifEchec: 'Annulée' }),
  });
  await simulerApi(page, reponses);
  await page.goto('/activite/ce-48300');
  await page.getByRole('button', { name: 'Annuler la commande' }).click();
  const feuille = page.getByRole('dialog', { name: 'Annuler la commande ?' });
  await expect(feuille.getByText(/n'annulez pas/)).toBeVisible();
  expect(envois).toHaveLength(0);
  await feuille.getByRole('button', { name: 'Annuler la commande' }).click();
  await expect(page.getByRole('heading', { name: "Détail de l'opération" })).toBeVisible();
  await expect(page.locator('main').getByText('Annulé', { exact: true }).first()).toBeVisible();
});

test("une vente depuis un autre portefeuille montre l'adresse d'envoi", async ({ page }) => {
  let corpsVente: unknown;
  const { reponses, envois } = suivre(EN_COURS.vente, {
    paiement: () => ({
      statut: 'paiementDeclare',
      confirmations: 7,
      etapes: [etape('initie', 2), etape('paiementDeclare', 0)],
    }),
  });
  await simulerApi(page, {
    ...reponses,
    'POST /v1/operations/ventes': ({ corps }) => {
      corpsVente = corps;
      return { statut: 201, corps: EN_COURS.vente };
    },
  });
  await page.goto('/vendre?crypto=USDT');
  await expect(page.getByText('Disponible : 100,00 USDT')).toBeVisible();
  await montant(page, 'Vous vendez').fill('150');
  await expect(page.getByText('Votre solde disponible est insuffisant.')).toBeVisible();
  await page.getByRole('radio', { name: /Un autre portefeuille/ }).check();
  await montant(page, 'Vous vendez').fill('10');
  await expect(page.getByText('9,70\u00a0USD')).toBeVisible();
  await page.getByRole('button', { name: 'Continuer' }).click();
  await expect(page.getByRole('img', { name: "QR code de l'adresse" })).toBeVisible();
  expect(corpsVente).toEqual({
    ...{ symbole: 'USDT', montantCrypto: '10', idCompteMobileMoney: '1', depuisPortefeuille: false, reseau: 'TRC20' },
    attendu: { montantTotal: '10', montantRecu: '9.7' },
  });
  await expect(page.getByText(ADRESSE)).toBeVisible();
  await page.getByRole('button', { name: "J'ai envoyé les USDT" }).click();
  await expect(page.getByRole('heading', { name: 'Réception de vos USDT' })).toBeVisible();
  await expect(page.getByRole('progressbar', { name: 'Confirmations' })).toHaveAttribute('aria-valuetext', '7 sur 19');
  expect(envois).toEqual([['paiement', {}]]);
});

test("un message de l'équipe demande de compléter le paiement", async ({ page }) => {
  const message = {
    ...etape('enVerification', 1),
    auteur: 'membre' as const,
    commentaire: 'La capture est illisible.',
  };
  await simulerApi(page, {
    'GET /v1/operations/CE-48300': {
      corps: {
        ...EN_COURS.achat,
        ...{ statut: 'enVerification', dateExpiration: null },
        etapes: [etape('initie', 9), etape('paiementDeclare', 5), etape('enVerification', 3), message],
      },
    },
  });
  await page.goto('/activite/ce-48300');
  await expect(page.getByText('La capture est illisible.')).toBeVisible();
  // Le message ne compte pas comme une étape de plus.
  await expect(page.locator('main ol li')).toHaveCount(4);
  await page.getByRole('button', { name: 'Compléter mon paiement' }).click();
  await expect(page.getByRole('dialog', { name: 'Déclarer mon paiement' })).toBeVisible();
});

test('une conversion se termine aussitôt', async ({ page }) => {
  await simulerApi(page, {
    'POST /v1/operations/conversions': {
      statut: 201,
      corps: {
        ...EN_COURS.achat,
        ...{
          reference: 'CE-48303',
          type: 'conversion',
          statut: 'termine',
          montantCrypto: '10',
          tauxConversion: '0.0000223',
        },
        ...{
          montantFrais: '0.1',
          uniteFrais: 'USDT',
          pourcentageFrais: '1',
          montantRecu: '0.000221',
          uniteRecue: 'BTC',
        },
        cible: { symbole: 'BTC', decimales: 8, montant: '0.000221' },
      },
    },
  });
  await page.goto('/convertir?crypto=USDT');
  await montant(page, 'De').fill('10');
  await expect(page.getByText(/Cours actualisé dans/)).toBeVisible();
  await page.getByRole('main').getByRole('button', { name: 'Convertir', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Conversion terminée' })).toBeVisible();
  await expect(page.getByText('0,000221 BTC ont été ajoutés à votre portefeuille.')).toBeVisible();
});

test("un envoi vérifie d'abord le destinataire", async ({ page }) => {
  let corpsEnvoi: unknown;
  await simulerApi(page, {
    'POST /v1/operations/destinataires': ({ corps }) =>
      (corps as { email: string }).email === 'marie.k@exemple.com'
        ? { corps: { nom: 'Marie K.', email: 'marie.k@exemple.com', estVerifie: true } }
        : refus(404, 'DESTINATAIRE_INTROUVABLE'),
    'POST /v1/operations/envois': ({ corps }) => {
      corpsEnvoi = corps;
      return {
        statut: 201,
        corps: {
          ...EN_COURS.achat,
          ...{ reference: 'CE-48304', type: 'envoi', statut: 'termine', montantCrypto: '20', montantTotal: '20.4' },
          ...{ montantFrais: '0.4', uniteFrais: 'USDT', pourcentageFrais: '2', montantRecu: '20', tiers: 'Marie K.' },
        },
      };
    },
  });
  await page.goto('/envoyer');
  const destinataire = page.getByRole('textbox', { name: 'Destinataire' });
  await destinataire.fill('inconnu@exemple.com');
  await destinataire.blur();
  await expect(page.getByText("Aucun compte Congo Exchange n'utilise cet email.")).toBeVisible();
  await destinataire.fill('marie.k@exemple.com');
  await destinataire.blur();
  await expect(page.getByText('Marie K. · compte vérifié')).toBeVisible();
  await montant(page, 'Montant').fill('20');
  await expect(page.getByText('20,40\u00a0USDT')).toBeVisible();
  await page.getByRole('button', { name: 'Envoyer', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Envoi terminé' })).toBeVisible();
  expect(corpsEnvoi).toEqual({
    ...{ symbole: 'USDT', montantCrypto: '20', email: 'marie.k@exemple.com' },
    attendu: { montantTotal: '20.4', montantRecu: '20' },
  });
});

test('un retrait se confirme avec un code', async ({ page }) => {
  let essais = 0;
  const retrait = { ...EN_COURS.retrait, dateCreation: ilYA(0.1), etapes: [etape('initie', 0.1)] };
  const { reponses } = suivre(retrait, {});
  const confirme = {
    ...EN_COURS.retrait,
    ...{ statut: 'enVerification', etapes: [etape('initie', 1), etape('enVerification', 0)] },
  };
  await simulerApi(page, {
    ...reponses,
    'POST /v1/operations/retraits': { statut: 201, corps: retrait },
    'POST /v1/operations/CE-48302/confirmation': () => {
      essais += 1;
      return essais === 1 ? refus(422, 'CODE_INVALIDE', { essaisRestants: 4 }) : { corps: confirme };
    },
    'GET /v1/operations/CE-48302': () => ({ corps: essais > 1 ? confirme : retrait }),
  });
  await page.goto('/retirer');
  await page.getByRole('textbox', { name: 'Adresse de destination' }).fill(ADRESSE);
  await montant(page, 'Montant').fill('30');
  await expect(page.getByText('29,00\u00a0USDT')).toBeVisible();
  await expect(page.getByText('24 à 48 h')).toBeVisible();
  await page.getByRole('button', { name: 'Continuer' }).click();
  const feuille = page.getByRole('dialog', { name: 'Confirmer le retrait' });
  await expect(feuille.getByRole('button', { name: /Renvoyer le code dans/ })).toBeDisabled();
  await feuille.getByRole('textbox').fill('111111');
  await feuille.getByRole('button', { name: 'Confirmer le retrait' }).click();
  await expect(feuille.getByText('Il vous reste 4 essais.', { exact: false })).toBeVisible();
  await feuille.getByRole('textbox', { name: 'Code à 6 chiffres' }).fill('123456');
  await feuille.getByRole('button', { name: 'Confirmer le retrait' }).click();
  await expect(page).toHaveURL(/ce-48302$/);
  await expect(page.getByRole('heading', { name: 'Retrait en cours de traitement' })).toBeVisible();
  await expect(page.getByText('Délai habituel : 24 à 48 h.', { exact: false })).toBeVisible();
});

test('sans identité vérifiée, le retrait renvoie à la vérification', async ({ page }) => {
  await simulerApi(page, { 'GET /v1/compte': { corps: { ...compte, niveauVerification: 0 } } });
  await page.goto('/retirer');
  await expect(page.getByRole('link', { name: 'Vérifier mon identité' })).toHaveAttribute('href', '/profil/identite');
  await expect(page.getByRole('textbox', { name: 'Adresse de destination' })).toHaveCount(0);
});

test("les formulaires tiennent dans la largeur de l'écran", async ({ page }) => {
  await simulerApi(page);
  for (const adresse of [
    '/acheter',
    '/vendre',
    '/convertir',
    '/envoyer',
    '/retirer',
    '/activite/ce-48300',
    '/activite/ce-48301',
  ]) {
    await page.goto(adresse);
    await expect(page.locator('main').getByRole('button').first()).toBeVisible();
    const depassement = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(depassement, adresse).toBeLessThanOrEqual(0);
  }
});

test('un client sans solde vend depuis un autre portefeuille', async ({ page }) => {
  await simulerApi(page, { 'GET /v1/portefeuille': { corps: { ...portefeuille, actifs: [] } } });
  await page.goto('/vendre');
  await expect(page.getByRole('radio', { name: /Un autre portefeuille/ })).toBeChecked();
});

test('un numéro Mobile Money en remplace un autre', async ({ page }) => {
  let comptes = COMPTES;
  const appels: string[] = [];
  const nouveau = compteMobileMoney('3', 'airtel', '+243 •••• 777', false);
  await simulerApi(page, {
    'GET /v1/comptes-mobile-money': () => ({ corps: { donnees: comptes } }),
    'POST /v1/comptes-mobile-money/codes': { corps: { numero: '+243970000777', secondesAvantRenvoi: 60 } },
    'POST /v1/comptes-mobile-money': () => {
      appels.push('ajout');
      comptes = [...comptes, nouveau];
      return { statut: 201, corps: { donnees: comptes } };
    },
    'POST /v1/comptes-mobile-money/3/par-defaut': () => {
      appels.push('defaut');
      comptes = comptes.map((c) => ({ ...c, estParDefaut: c.idCompteMobileMoney === '3' }));
      return { corps: { donnees: comptes } };
    },
    'DELETE /v1/comptes-mobile-money/1': () => {
      appels.push('retrait');
      comptes = comptes.filter((c) => c.idCompteMobileMoney !== '1');
      return { corps: { donnees: comptes } };
    },
  });
  await page.goto('/profil');
  await page.getByRole('button', { name: 'Modifier Airtel Money +243 •••• 412' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Changer le numéro' }).click();
  const feuille = page.getByRole('dialog', { name: 'Changer le numéro' });
  await feuille.getByRole('textbox', { name: 'Nouveau numéro' }).fill('970 000 777');
  await feuille.getByRole('button', { name: 'Recevoir le code' }).click();
  await feuille.getByRole('textbox', { name: 'Code à 6 chiffres' }).fill('123456');
  await feuille.getByRole('button', { name: 'Confirmer le numéro' }).click();
  await expect(page.getByText('+243 •••• 777 · Par défaut')).toBeVisible();
  await expect(page.getByText('+243 •••• 412')).toHaveCount(0);
  expect(appels).toEqual(['ajout', 'defaut', 'retrait']);
});
