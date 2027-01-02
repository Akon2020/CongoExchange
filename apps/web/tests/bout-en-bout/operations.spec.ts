import { expect, test, type Page } from '@playwright/test';
import { IMAGE } from '../parcours/clientsSimules';
import { attendreCourriel, inviter, MOT_DE_PASSE_EQUIPE, rejoindre, reprendreApplication } from './outils';

const MARQUE = Date.now();
/** Sept chiffres propres à cet essai. */
const NUMERO = String(MARQUE).slice(-7);
const MOT_DE_PASSE = 'Kivu-2026-ok';
const FILE = '/admin/operations/file-de-validation';
const ADRESSE = 'TJRabPrwbZy45sbavfcjinPJC18kjpRTv8';
const CODE = /\b(\d{6})\b/;
const courriel = (nom: string) => `${nom}-${MARQUE}@exemple.com`;
const txid = (chiffre: string) => `${chiffre}${MARQUE}`.padEnd(64, chiffre);
const lus = new Set<string>();

let admin: Page;
let agent: Page;
let finance: Page;
let client: Page;

async function inscrire(page: Page, prenom: string, nom: string, telephone: string) {
  await page.goto('/inscription');
  await page.getByLabel('Prénom').fill(prenom);
  await page.getByLabel('Nom', { exact: true }).fill(nom);
  await page.getByLabel('Pays').selectOption('cd');
  await page.getByLabel('Téléphone Mobile Money').fill(telephone);
  await page.getByRole('textbox', { name: 'Adresse email' }).fill(courriel(prenom.toLowerCase()));
  await page.getByRole('button', { name: 'Continuer' }).click();
  await page.getByRole('textbox', { name: 'Mot de passe', exact: true }).fill(MOT_DE_PASSE);
  await page.getByLabel('Confirmer le mot de passe').fill(MOT_DE_PASSE);
  await page.getByRole('button', { name: 'Créer mon compte' }).click();
  await expect(page.getByRole('heading', { name: 'Vérifiez votre email' })).toBeVisible();
  await page.getByLabel('Code à 6 chiffres').fill(await attendreCourriel(courriel(prenom.toLowerCase()), CODE, lus));
  await page.getByRole('button', { name: 'Vérifier' }).click();
  await page.waitForURL('/tableau-de-bord');
}

const montant = (libelle: string) => client.getByRole('textbox', { name: libelle, exact: true });

/** Référence de l'opération ouverte, lue dans l'adresse. */
async function lireReference() {
  await client.waitForURL(/\/activite\/ce-\d+$/);
  return (client.url().split('/').at(-1) ?? '').toUpperCase();
}

/** Solde disponible en USDT ; plus rien n'est en attente. */
async function solde(attendu: string) {
  await client.goto('/portefeuille');
  await expect(client.getByRole('row', { name: new RegExp(`^Tether USDT ${attendu} 0,00 `) })).toBeVisible();
}

async function cocherTout(page: Page) {
  await expect(page.getByRole('checkbox').first()).toBeEnabled();
  for (const controle of await page.getByRole('checkbox').all()) await controle.check();
}

/** L'ordre passe de la file à sa validation, tous contrôles cochés. */
async function traiter(page: Page, reference: string, bouton: string, idTransaction?: string) {
  await page.goto(FILE);
  await page.getByRole('link', { name: new RegExp(reference) }).click();
  await page.getByRole('button', { name: 'Prendre en charge' }).click();
  await expect(page.getByText('Assigné à Grâce M.')).toBeVisible();
  await cocherTout(page);
  if (idTransaction) await page.getByLabel('ID de la transaction Mobile Money').fill(idTransaction);
  await page.getByRole('button', { name: bouton }).click();
  await expect(page.getByRole('checkbox')).toHaveCount(0);
}

const ouvrirRetrait = async (page: Page, reference: string, vue?: string) => {
  await page.goto(`/admin/operations/retraits${vue ? `?vue=${vue}` : ''}`);
  await page.getByRole('button', { name: new RegExp(reference) }).click();
  return page.getByRole('dialog', { name: `Retrait ${reference}` });
};

test.describe.configure({ mode: 'serial' });

test.beforeAll(async ({ browser }) => {
  [admin, agent, finance, client] = (await Promise.all([1, 2, 3, 4].map(() => browser.newPage()))) as [
    Page,
    Page,
    Page,
    Page,
  ];
});

test("l'équipe et deux clients rejoignent la plateforme", async ({ page }) => {
  test.slow();
  await admin.goto('/admin/connexion?suite=%2Fadmin%2Fadministration%2Fequipe');
  await admin.getByLabel('Email professionnel').fill('admin@exemple.com');
  await admin.getByRole('textbox', { name: 'Mot de passe', exact: true }).fill(MOT_DE_PASSE_EQUIPE);
  await admin.getByRole('button', { name: 'Continuer' }).click();
  await admin.getByLabel('Code à 6 chiffres').fill(await reprendreApplication().code());
  await admin.getByRole('button', { name: 'Vérifier' }).click();
  await admin.waitForURL('/admin/administration/equipe');
  await inviter(admin, 'Grâce Mapendo', courriel('grace'), /^Agent de validation/);
  await inviter(admin, 'Didier Mbemba', courriel('didier'), /^Finance/);
  const lien = /(http\S+#jeton=[\w.-]+)/;
  await rejoindre(agent, await attendreCourriel(courriel('grace'), lien, lus));
  await rejoindre(finance, await attendreCourriel(courriel('didier'), lien, lus));

  await inscrire(client, 'Aline', 'Mukendi', `81${NUMERO}`);
  await inscrire(page, 'Marie', 'Kavira', `82${NUMERO}`);

  await client.goto('/profil/identite');
  await client.getByLabel('Date de naissance').fill('1995-04-18');
  await client.getByRole('button', { name: 'Continuer' }).click();
  for (const face of ['Recto', 'Verso', 'Selfie']) {
    const name = `${face.toLowerCase()}.png`;
    await client.getByLabel(face, { exact: true }).setInputFiles({ name, mimeType: 'image/png', buffer: IMAGE });
    await expect(client.getByText(`${name} · 0,1 Mo`)).toBeVisible();
  }
  await client.getByRole('button', { name: 'Continuer' }).click();
  await client.getByRole('button', { name: 'Envoyer mes documents' }).click();
  await expect(client.getByRole('heading', { name: 'Documents en cours de vérification' })).toBeVisible();
  await admin.goto('/admin/clients/verifications');
  await admin.getByRole('link', { name: /Aline Mukendi/ }).last().click();
  await cocherTout(admin);
  await admin.getByRole('button', { name: "Valider l'identité" }).click();
  await expect(admin.getByText(/^Par Jonas K.*, le /)).toBeVisible();
});

test("un achat payé par Mobile Money est crédité après le contrôle de l'équipe", async () => {
  await client.goto('/acheter?crypto=USDT');
  await client.getByRole('button', { name: 'Airtel Money Ajouter un numéro' }).click();
  const ajout = client.getByRole('dialog', { name: 'Ajouter un numéro' });
  await ajout.getByRole('textbox', { name: 'Nouveau numéro' }).fill(`097${NUMERO}`);
  await ajout.getByRole('button', { name: 'Recevoir le code' }).click();
  await ajout.getByLabel('Code à 6 chiffres').fill(await attendreCourriel(courriel('aline'), CODE, lus));
  await ajout.getByRole('button', { name: 'Confirmer le numéro' }).click();
  await expect(ajout).toBeHidden();

  await montant('Vous payez').fill('500');
  await expect(client.getByText('525,00\u00a0USD')).toBeVisible();
  await client.getByRole('button', { name: 'Continuer' }).click();
  await client.getByRole('button', { name: 'Confirmer et payer' }).dblclick();
  const reference = await lireReference();
  await client.getByRole('button', { name: "J'ai payé" }).click();
  const feuille = client.getByRole('dialog', { name: 'Déclarer mon paiement' });
  await feuille.getByRole('textbox').fill(`PP${MARQUE}.A1`);
  await feuille
    .getByLabel('Capture du paiement (facultatif)')
    .setInputFiles({ name: 'recu.png', mimeType: 'image/png', buffer: IMAGE });
  await expect(feuille.getByText(/recu\.png/)).toBeVisible();
  await feuille.getByRole('button', { name: 'Confirmer le paiement' }).click();
  await expect(client.getByRole('heading', { name: 'Paiement en cours de vérification' })).toBeVisible();

  // Le double clic n'a créé qu'un achat.
  await client.goto('/activite');
  await expect(client.getByRole('main').getByRole('link', { name: /Achat/ })).toHaveCount(1);

  await agent.goto(`${FILE}/${reference.toLowerCase()}`);
  await agent.getByRole('button', { name: 'Agrandir : Preuve de paiement déclarée' }).click();
  await expect(agent.getByRole('dialog').getByRole('img')).toBeVisible();
  await traiter(agent, reference, 'Valider et créditer les USDT');
  await solde('500,00');
});

test('une vente depuis le portefeuille est payée sur Mobile Money', async () => {
  await client.goto('/vendre?crypto=USDT');
  await montant('Vous vendez').fill('100');
  await expect(client.getByText('97,00\u00a0USD')).toBeVisible();
  await client.getByRole('button', { name: 'Confirmer la vente' }).click();
  await expect(client.getByRole('heading', { name: 'Vente en cours de traitement' })).toBeVisible();
  const reference = await lireReference();
  await traiter(agent, reference, 'Marquer comme payé', `MP${MARQUE}`);
  await client.reload();
  await expect(client.getByText('Terminé').first()).toBeVisible();
  await solde('400,00');
});

test('une conversion change aussitôt les soldes', async () => {
  await client.goto('/convertir?crypto=USDT');
  await montant('De').fill('40');
  await expect(client.getByText(/Cours actualisé dans/)).toBeVisible();
  await client.getByRole('main').getByRole('button', { name: 'Convertir', exact: true }).click();
  await expect(client.getByRole('heading', { name: 'Conversion terminée' })).toBeVisible();
  await solde('360,00');
});

test("un envoi au-delà du seuil attend l'accord de l'équipe", async () => {
  await client.goto('/envoyer');
  await client.getByRole('textbox', { name: 'Destinataire' }).fill(courriel('marie'));
  await client.getByRole('textbox', { name: 'Destinataire' }).blur();
  await expect(client.getByText(/^Marie K\./)).toBeVisible();
  await montant('Montant').fill('301');
  await client.getByRole('button', { name: 'Envoyer', exact: true }).click();
  await expect(client.getByRole('heading', { name: 'Envoi en cours de contrôle' })).toBeVisible();

  await admin.goto('/admin/operations/transferts?vue=bloques');
  await admin
    .getByRole('row', { name: /Aline Mukendi/ })
    .getByRole('button')
    .click();
  const fenetre = admin.getByRole('dialog', { name: /^Transfert CE-/ });
  await fenetre.getByRole('button', { name: 'Refuser' }).click();
  await fenetre.getByLabel('Message au client').fill('Montant à justifier');
  await fenetre.getByRole('button', { name: 'Confirmer le rejet' }).click();
  await expect(fenetre.getByText('Montant à justifier')).toBeVisible();
  // Le montant bloqué revient en entier, frais compris.
  await solde('360,00');
});

test('un retrait demande un code, puis deux validations de deux personnes', async () => {
  await client.goto('/retirer');
  await client.getByRole('textbox', { name: 'Adresse de destination' }).fill(ADRESSE);
  await montant('Montant').fill('60');
  await expect(client.getByText('59,00\u00a0USDT')).toBeVisible();
  await client.getByRole('button', { name: 'Continuer' }).click();
  const feuille = client.getByRole('dialog', { name: 'Confirmer le retrait' });
  await feuille.getByRole('textbox').fill(await attendreCourriel(courriel('aline'), CODE, lus));
  await feuille.getByRole('button', { name: 'Confirmer le retrait' }).click();
  await expect(client.getByRole('heading', { name: 'Retrait en cours de traitement' })).toBeVisible();
  const reference = await lireReference();

  const premier = await ouvrirRetrait(agent, reference);
  await premier.getByRole('button', { name: 'Donner la première validation' }).click();
  await expect(premier.getByText('La seconde revient à une autre personne.', { exact: false })).toBeVisible();
  await expect(premier.getByRole('button', { name: /validation/ })).toHaveCount(0);

  const second = await ouvrirRetrait(finance, reference);
  await second.getByRole('button', { name: 'Donner la seconde validation' }).click();
  await second.getByLabel("TXID de l'envoi").fill(txid('b'));
  await second.getByRole('button', { name: "Confirmer l'envoi" }).click();
  await expect(second.getByLabel("TXID de l'envoi")).toHaveCount(0);
  await client.reload();
  await expect(client.getByText('Terminé').first()).toBeVisible();
  await solde('300,00');
});
