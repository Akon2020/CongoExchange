import { onlineManager } from '@tanstack/react-query';
import { getStringAsync } from 'expo-clipboard';
import { act, fireEvent, renderRouter, screen, waitFor, within } from 'expo-router/testing-library';
import { erreursApi as ERREURS } from '@/i18n/fr.json';
import { usePreferences } from '@/services/preferences';
import { clientRequetes } from '@/services/reseau';
import { fermerSession } from '@/services/session';
import { detail, etape, portefeuille } from './actifsSimules';
import { COMPTE, configuration, connecter, erreur, simulerApi, type Appel, type Routes } from './apiSimulee';
import { DESTINATAIRES, EN_COURS } from './echangesSimules';

const ADRESSE = 'TQn9Y2khEsLJW1ChVWFMSMeRDow5Kx7LpD';
const CLE = /^[\w-]{16,64}$/;

async function ouvrir(initialUrl: string) {
  await renderRouter('./app', { initialUrl });
  await act(() => jest.advanceTimersByTimeAsync(50));
}
const appuyer = async (role: 'button' | 'radio' | 'tab' | 'switch' | 'checkbox', name: string | RegExp) =>
  fireEvent.press(await screen.findByRole(role, { name }));
const remplir = async (libelle: string, valeur: string) =>
  fireEvent.changeText(await screen.findByLabelText(libelle), valeur);
const bouton = (name: string | RegExp) => screen.getByRole('button', { name });
const pret = (name: string | RegExp) => waitFor(() => expect(bouton(name)).toBeEnabled());

/** Opération créée, puis lue par son écran de suivi. */
const creer = (route: string, operation: { reference: string }): Routes => ({
  [`POST /v1/operations/${route}`]: [201, operation],
  [`GET /v1/operations/${operation.reference}`]: [200, operation],
});
const creations = (appels: Appel[], route: string) =>
  appels.filter((appel) => appel.route === `POST /v1/operations/${route}`);

beforeAll(async () => {
  simulerApi();
  await ouvrir('/');
}, 180_000);

beforeEach(async () => {
  clientRequetes.clear();
  await act(() => fermerSession());
  await act(async () => {
    await connecter();
    usePreferences.setState({ theme: 'clair', langue: 'fr', presentationVue: true, soldesMasques: false });
  });
});

afterEach(async () => {
  await act(() => onlineManager.setOnline(true));
});

describe('acheter', () => {
  it('va du montant au paiement, en trois étapes', async () => {
    const appels = simulerApi(creer('achats', EN_COURS.achat));
    await ouvrir('/echanger/acheter?crypto=USDT');
    expect(await screen.findByText('Minimum 10,00\u00a0USD')).toBeOnTheScreen();
    expect(bouton('Continuer')).toBeDisabled();
    await remplir('Vous payez', '50');
    expect(await screen.findByText('52,50\u00a0USD')).toBeOnTheScreen();
    expect(screen.getByText('Frais de service (5\u00a0%)')).toBeOnTheScreen();
    expect(screen.getByText("Cours actualisé à l'instant")).toBeOnTheScreen();

    await appuyer('button', 'Continuer');
    expect(await screen.findByText('Étape 2 sur 3')).toBeOnTheScreen();
    await appuyer('button', 'Vérifier');
    expect(await screen.findByText('Airtel Money · +243 •••• 412')).toBeOnTheScreen();
    await appuyer('button', 'Confirmer et payer');

    await waitFor(() => expect(screen).toHavePathname('/portefeuille/operation/CE-48300'));
    const [creation, ...autres] = creations(appels, 'achats');
    expect(autres).toHaveLength(0);
    expect(creation?.enTetes['Idempotency-Key']).toMatch(CLE);
    expect(creation?.corps).toEqual({
      ...{ symbole: 'USDT', montantFiat: '50', idCompteMobileMoney: '1' },
      attendu: { montantTotal: '52.5', montantRecu: '50' },
    });
  });

  it("vérifie l'adresse d'un autre portefeuille avant de payer", async () => {
    const appels = simulerApi(creer('achats', EN_COURS.achat));
    await ouvrir('/echanger/acheter?crypto=USDT');
    await remplir('Vous payez', '50');
    await pret('Continuer');
    await appuyer('button', 'Continuer');
    await appuyer('radio', 'Une autre adresse');
    await remplir('Adresse USDT · TRC20', '0x52908400098527886E0F7030069857D2E4169EE7');
    await fireEvent(screen.getByLabelText('Adresse USDT · TRC20'), 'blur');
    expect(await screen.findByText("Cette adresse n'est pas une adresse TRC20 valide.")).toBeOnTheScreen();
    expect(bouton('Vérifier')).toBeDisabled();

    jest.mocked(getStringAsync).mockResolvedValueOnce(` ${ADRESSE}\n`);
    await appuyer('button', 'Coller');
    expect(await screen.findByText('Format TRC20 reconnu')).toBeOnTheScreen();
    await appuyer('button', 'Vérifier');
    await screen.findByText('Étape 3 sur 3');
    expect(bouton('Confirmer et payer')).toBeDisabled();
    await appuyer('checkbox', "J'ai vérifié l'adresse de réception et son réseau.");
    await appuyer('button', 'Confirmer et payer');
    await waitFor(() => expect(creations(appels, 'achats')).toHaveLength(1));
    expect(creations(appels, 'achats')[0]?.corps).toMatchObject({ adresseReception: ADRESSE, reseau: 'TRC20' });
  });

  it('lit une adresse dans un QR code', async () => {
    simulerApi();
    await ouvrir('/echanger/acheter?crypto=USDT');
    await remplir('Vous payez', '50');
    await pret('Continuer');
    await appuyer('button', 'Continuer');
    await appuyer('radio', 'Une autre adresse');
    await appuyer('button', 'Scanner');
    await fireEvent(await screen.findByTestId('camera-back'), 'barcodeScanned', { data: `tron:${ADRESSE}?amount=5` });
    expect(await screen.findByText('Format TRC20 reconnu')).toBeOnTheScreen();
    expect(screen.getByLabelText('Adresse USDT · TRC20')).toHaveProp('value', ADRESSE);
    expect(screen.queryByTestId('camera-back')).toBeNull();
  });

  it('renvoie la même clé après une coupure, et une nouvelle après un refus', async () => {
    let essai = 0;
    const appels = simulerApi({
      ...creer('achats', EN_COURS.achat),
      'POST /v1/operations/achats': () => {
        essai += 1;
        if (essai === 1) throw new TypeError('Network request failed');
        return essai === 2 ? erreur(409, 'COTATION_MODIFIEE') : [201, EN_COURS.achat];
      },
    });
    await ouvrir('/echanger/acheter?crypto=USDT');
    await remplir('Vous payez', '50');
    await pret('Continuer');
    await appuyer('button', 'Continuer');
    await appuyer('button', 'Vérifier');
    await appuyer('button', 'Confirmer et payer');
    await waitFor(() => expect(creations(appels, 'achats')).toHaveLength(1));
    await pret('Confirmer et payer');
    await appuyer('button', 'Confirmer et payer');
    expect(await screen.findByText(ERREURS.COTATION_MODIFIEE)).toBeOnTheScreen();
    await pret('Confirmer et payer');
    await appuyer('button', 'Confirmer et payer');
    await waitFor(() => expect(screen).toHavePathname('/portefeuille/operation/CE-48300'));
    const cles = creations(appels, 'achats').map(({ enTetes }) => enTetes['Idempotency-Key']);
    expect(cles).toHaveLength(3);
    expect(cles[1]).toBe(cles[0]);
    expect(cles[2]).not.toBe(cles[1]);
  });

  it('montre le refus du montant sous la saisie', async () => {
    simulerApi({
      'GET /v1/cotations': erreur(422, 'MONTANT_TROP_FAIBLE', { minimum: '10', unite: 'USD' }),
    });
    await ouvrir('/echanger/acheter?crypto=USDT');
    await remplir('Vous payez', '2');
    expect(await screen.findByText(/^Le minimum est de 10\sUSD\.$/)).toBeOnTheScreen();
    expect(bouton('Continuer')).toBeDisabled();
    await remplir('Vous payez', '2,5,1');
    expect(await screen.findByText('Saisissez un montant valide.')).toBeOnTheScreen();
  });

  it('ne permet aucune opération hors connexion', async () => {
    simulerApi();
    await ouvrir('/echanger/acheter?crypto=USDT');
    await remplir('Vous payez', '50');
    await pret('Continuer');
    await act(() => onlineManager.setOnline(false));
    expect(bouton('Continuer')).toBeDisabled();
  });

  it('change de crypto et de compte Mobile Money', async () => {
    simulerApi();
    await ouvrir('/echanger/acheter?crypto=USDT');
    await appuyer('button', 'Vous recevez, USDT, Tether');
    await remplir('Rechercher une crypto', 'bit');
    expect(screen.queryByRole('radio', { name: /^Ethereum/ })).toBeNull();
    await appuyer('radio', /^Bitcoin, BTC/);
    expect(await screen.findByRole('button', { name: 'Vous recevez, BTC, Bitcoin' })).toBeOnTheScreen();

    await appuyer('button', 'Payer avec, USD, Airtel Money');
    expect(await screen.findByText('Moyens disponibles : Congo (RDC)')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'M-Pesa, Ajouter un numéro' })).toBeOnTheScreen();
    await appuyer('radio', 'Orange Money, +243 •••• 018');
    expect(await screen.findByRole('button', { name: 'Payer avec, USD, Orange Money' })).toBeOnTheScreen();
  });
});

describe('vendre', () => {
  it('prend les cryptos du solde en deux étapes', async () => {
    const vente = detail('CE-47990', {
      ...{ reference: 'CE-48305', statut: 'enVerification', viaPortefeuille: true },
      etapes: [etape('initie', 0), etape('enVerification', 0)],
    });
    const appels = simulerApi(creer('ventes', vente));
    await ouvrir('/echanger/vendre?crypto=USDT');
    await appuyer('button', 'Utiliser 25 % du solde');
    expect(screen.getByLabelText('Vous vendez')).toHaveProp('value', '25');
    await remplir('Vous vendez', '250');
    expect(await screen.findByText(ERREURS.SOLDE_INSUFFISANT)).toBeOnTheScreen();
    await remplir('Vous vendez', '10');
    expect(await screen.findByText('Étape 1 sur 2')).toBeOnTheScreen();
    await pret('Continuer');
    await appuyer('button', 'Continuer');
    expect(await screen.findByText('+243 •••• 412 · Roland Rugenge')).toBeOnTheScreen();
    await appuyer('button', 'Confirmer la vente');

    expect(await screen.findByRole('header', { name: 'Vente enregistrée' })).toBeOnTheScreen();
    expect(creations(appels, 'ventes')[0]?.corps).toEqual({
      ...{ symbole: 'USDT', montantCrypto: '10', idCompteMobileMoney: '1', depuisPortefeuille: true },
      attendu: { montantTotal: '10', montantRecu: '9.7' },
    });
    await appuyer('button', 'Suivre mon opération');
    expect(await screen.findByText('Envoi du paiement')).toBeOnTheScreen();
  });

  it("donne une adresse pour des cryptos venues d'un autre portefeuille", async () => {
    const appels = simulerApi(creer('ventes', EN_COURS.vente));
    await ouvrir('/echanger/vendre?crypto=USDT');
    await remplir('Vous vendez', '10');
    await appuyer('radio', /^Un autre portefeuille/);
    expect(await screen.findByText('Étape 1 sur 3')).toBeOnTheScreen();
    await pret('Continuer');
    await appuyer('button', 'Continuer');
    await screen.findByText('Étape 2 sur 3');
    await appuyer('button', 'Continuer');
    expect(await screen.findByText('Étape 3 sur 3')).toBeOnTheScreen();
    expect(screen.getByText(ADRESSE)).toBeOnTheScreen();
    expect(creations(appels, 'ventes')[0]?.corps).toMatchObject({ depuisPortefeuille: false, reseau: 'TRC20' });
  });

  it("passe à l'achat en gardant la crypto", async () => {
    simulerApi();
    await ouvrir('/echanger/vendre?crypto=BTC');
    await screen.findByRole('button', { name: 'Vous vendez, BTC, Bitcoin' });
    await appuyer('button', "Passer de l'achat à la vente");
    expect(await screen.findByRole('button', { name: 'Vous recevez, BTC, Bitcoin' })).toBeOnTheScreen();
  });
});

describe('convertir', () => {
  it('montre un aperçu avant de convertir', async () => {
    const conversion = detail('CE-47702', {
      ...{ montantRecu: '0.00022087', uniteRecue: 'BTC', montantFrais: '0.1', tauxConversion: '0.00002231' },
      ...{ pourcentageFrais: '1' },
    });
    const appels = simulerApi({ 'POST /v1/operations/conversions': [201, conversion] });
    await ouvrir('/echanger/convertir?crypto=USDT');
    await remplir('De', '10');
    await pret('Aperçu de la conversion');
    await appuyer('button', 'Aperçu de la conversion');
    await appuyer('button', 'Convertir maintenant');
    expect(await screen.findByRole('header', { name: 'Conversion terminée' })).toBeOnTheScreen();
    expect(screen.getByText('CE-47702')).toBeOnTheScreen();
    expect(creations(appels, 'conversions')[0]?.corps).toMatchObject({
      ...{ symbole: 'USDT', symboleCible: 'BTC', montantCrypto: '10' },
    });
    await appuyer('button', 'Nouvelle conversion');
    expect(await screen.findByLabelText('De')).toHaveProp('value', '');
  });
});

describe('envoyer', () => {
  const envoi = detail('CE-47431', { montantTotal: '20.4', montantRecu: '20', pourcentageFrais: '2' });

  it('trouve le client, puis demande une confirmation', async () => {
    const appels = simulerApi({
      'POST /v1/operations/destinataires': ({ corps }) =>
        corps?.email === DESTINATAIRES[0]?.email ? [200, DESTINATAIRES[0]] : erreur(404, 'DESTINATAIRE_INTROUVABLE'),
      'POST /v1/operations/envois': [201, envoi],
    });
    await ouvrir('/echanger/envoyer?crypto=USDT');
    const chercher = async (email: string) => {
      // L'indicateur d'étapes porte le même nom que le champ.
      await fireEvent.changeText(await screen.findByPlaceholderText('Son adresse email'), email);
      await appuyer('button', 'Continuer');
    };
    await chercher('inconnu@exemple.com');
    expect(await screen.findByText(ERREURS.DESTINATAIRE_INTROUVABLE)).toBeOnTheScreen();
    await chercher('marie.k@exemple.com');
    expect(await screen.findByText('Marie K. · compte vérifié')).toBeOnTheScreen();

    await remplir('Vous envoyez', '99');
    expect(await screen.findByText(ERREURS.SOLDE_INSUFFISANT)).toBeOnTheScreen();
    await remplir('Vous envoyez', '20');
    await remplir('Message (facultatif)', 'Pour le marché');
    await pret('Continuer');
    await appuyer('button', 'Continuer');
    expect(await screen.findByText('Pour le marché')).toBeOnTheScreen();
    await appuyer('button', 'Envoyer 20,00\u00a0USDT');
    expect(await screen.findByRole('header', { name: 'Envoi terminé' })).toBeOnTheScreen();
    expect(creations(appels, 'envois')[0]?.corps).toEqual({
      ...{ symbole: 'USDT', montantCrypto: '20', email: 'marie.k@exemple.com', message: 'Pour le marché' },
      attendu: { montantTotal: '20.4', montantRecu: '20' },
    });
  });

  it("signale un envoi contrôlé par l'équipe", async () => {
    simulerApi({ 'POST /v1/operations/envois': [201, { ...envoi, statut: 'enVerification' }] });
    await ouvrir('/echanger/envoyer?crypto=USDT');
    await appuyer('button', 'Marie K., marie.k@exemple.com');
    await remplir('Vous envoyez', '20');
    await pret('Continuer');
    await appuyer('button', 'Continuer');
    await appuyer('button', 'Envoyer 20,00\u00a0USDT');
    expect(await screen.findByRole('header', { name: 'Envoi en cours de contrôle' })).toBeOnTheScreen();
  });
});

describe('retirer', () => {
  it('demande une identité vérifiée quand la règle le prévoit', async () => {
    simulerApi({ 'GET /v1/config/public': configuration({ 'retraits.identiteObligatoire': true }) });
    await ouvrir('/echanger/retirer');
    expect(await screen.findByText('Vérifiez votre identité pour retirer')).toBeOnTheScreen();
    await appuyer('button', 'Vérifier mon identité');
    await waitFor(() => expect(screen).toHavePathname('/profil/identite'));
  });

  it('crée la demande, puis la confirme avec le code', async () => {
    const enVerification = {
      ...EN_COURS.retrait,
      ...{ statut: 'enVerification', etapes: [etape('initie', 1), etape('enVerification', 0)] },
    };
    let courant: object = EN_COURS.retrait;
    const appels = simulerApi({
      ...creer('retraits', EN_COURS.retrait),
      'GET /v1/operations/CE-48302': () => [200, courant],
      'GET /v1/compte': [200, { ...COMPTE, niveauVerification: 1 }],
      'POST /v1/operations/CE-48302/confirmation': ({ corps }) => {
        if (corps?.code !== '123456') return erreur(422, 'CODE_INVALIDE');
        courant = enVerification;
        return [200, courant];
      },
    });
    await ouvrir('/echanger/retirer?crypto=USDT');
    await remplir('Montant à retirer', '30');
    await remplir('Adresse de destination', 'TXa4FmHwLrZ3nW8vJcQp6tYb1kDs92KcVb');
    expect(await screen.findByText('29,00\u00a0USDT')).toBeOnTheScreen();
    await pret('Continuer');
    await appuyer('button', 'Continuer');

    expect(await screen.findByText('Code de confirmation')).toBeOnTheScreen();
    expect(creations(appels, 'retraits')[0]?.corps).toMatchObject({ montantCrypto: '30', reseau: 'TRC20' });
    await remplir('Code à 6 chiffres', '000000');
    await appuyer('button', 'Confirmer le retrait');
    expect(await screen.findByText(ERREURS.CODE_INVALIDE)).toBeOnTheScreen();
    await remplir('Code à 6 chiffres', '123456');
    await appuyer('button', 'Confirmer le retrait');
    expect(await screen.findByRole('header', { name: 'Retrait en traitement' })).toBeOnTheScreen();
    expect(screen.getByText(/24 à 48 h/)).toBeOnTheScreen();
  });

  it('ne propose rien quand aucune crypto ne peut être retirée', async () => {
    simulerApi({ 'GET /v1/cryptos': [200, { donnees: [] }] });
    await ouvrir('/echanger/retirer');
    expect(await screen.findByText('Aucune crypto disponible')).toBeOnTheScreen();
  });
});

it("sans solde, aucune part du solde n'est proposée", async () => {
  const actifs = portefeuille.actifs.map((actif) => ({ ...actif, disponible: '0' }));
  simulerApi({ 'GET /v1/portefeuille': [200, { ...portefeuille, actifs }] });
  await ouvrir('/echanger/vendre?crypto=USDT');
  const sources = await screen.findByLabelText("D'où viennent vos USDT ?");
  await waitFor(() => expect(within(sources).getByRole('radio', { name: /^Un autre/ })).toBeChecked());
  expect(screen.queryByRole('button', { name: /du solde$/ })).toBeNull();
});
