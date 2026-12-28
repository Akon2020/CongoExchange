import { onlineManager } from '@tanstack/react-query';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { erreursApi as ERREURS } from '@/i18n/fr.json';
import { usePreferences } from '@/services/preferences';
import { clientRequetes } from '@/services/reseau';
import { fermerSession } from '@/services/session';
import { DETAIL_ETH, OPERATIONS, portefeuille } from './actifsSimules';
import { COMPTE, configuration, connecter, erreur, simulerApi, type Routes } from './apiSimulee';

async function ouvrir(initialUrl = '/') {
  await renderRouter('./app', { initialUrl });
  await act(() => jest.advanceTimersByTimeAsync(50));
}
const appuyer = async (role: 'button' | 'radio' | 'tab' | 'switch', name: string | RegExp) =>
  fireEvent.press(await screen.findByRole(role, { name }));
const SANS_OPERATION: Routes = { 'GET /v1/operations': [200, { donnees: [], total: 0, curseurSuivant: null }] };
const VIDE = {
  ...portefeuille,
  valeurTotale: '0',
  variation24h: '0',
  actifs: portefeuille.actifs.map((actif) => ({ ...actif, disponible: '0', enAttente: '0' })),
};

beforeAll(async () => {
  simulerApi();
  await ouvrir();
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

describe('accueil', () => {
  it('montre le solde, son équivalent local et les marchés', async () => {
    simulerApi();
    await ouvrir();
    expect(await screen.findByText('100,00')).toBeOnTheScreen();
    expect(screen.getByText('Roland')).toBeOnTheScreen();
    expect(screen.getByText('≈ 240\u202f000\u00a0FC')).toBeOnTheScreen();
    expect(screen.getByText('-0,03\u00a0$ sur 24 h')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /^Bitcoin, BTC, 44\s822,00/ })).toBeOnTheScreen();
    expect(screen.queryByText('Bien démarrer')).toBeNull();

    await appuyer('button', 'Hausses');
    expect(screen.queryByRole('button', { name: /^Bitcoin, / })).toBeNull();
    expect(screen.getByRole('button', { name: /^Ethereum, / })).toBeOnTheScreen();
  });

  it('cache tous les montants personnels, et garde ce choix', async () => {
    simulerApi();
    await ouvrir();
    await appuyer('switch', 'Masquer les soldes');
    expect(screen.queryByText('100,00')).toBeNull();
    expect(screen.queryByText(/240\s000/)).toBeNull();
    expect(usePreferences.getState().soldesMasques).toBe(true);

    await appuyer('tab', 'Portefeuille');
    expect(await screen.findByRole('button', { name: /^Tether, ••••• USDT/ })).toBeOnTheScreen();
    expect(screen.queryByText('100,00')).toBeNull();
  });

  it("rappelle un achat à payer, sauf si son délai est passé", async () => {
    const achat = (minutes: number) => ({
      ...OPERATIONS[0],
      statut: 'enAttentePaiement',
      dateExpiration: new Date(Date.now() + minutes * 60_000).toISOString(),
    });
    const avec = (minutes: number) =>
      simulerApi({ 'GET /v1/operations': [200, { donnees: [achat(minutes)], total: 1, curseurSuivant: null }] });
    avec(14);
    await ouvrir();
    expect(await screen.findByText(/^52,50\sUSD via Airtel Money · expire dans 14 min$/)).toBeOnTheScreen();
    await appuyer('button', 'Payer');
    expect(screen).toHavePathname('/portefeuille/operation/CE-48213');

    clientRequetes.clear();
    avec(-1);
    await ouvrir();
    await screen.findByText('100,00');
    expect(screen.queryByText('Achat en attente de votre paiement')).toBeNull();
  });

  it('guide un nouveau client', async () => {
    simulerApi({
      ...SANS_OPERATION,
      'GET /v1/portefeuille': [200, VIDE],
      'GET /v1/config/public': configuration({ 'limites.achat.minimum': '10' }),
    });
    await ouvrir();
    expect(await screen.findByText('1 sur 3')).toBeOnTheScreen();
    expect(screen.getByText(/^Dès 10\s\$|^Dès 10\sUSD/)).toBeOnTheScreen();
    await appuyer('button', 'Commencer : Vérifier votre identité');
    expect(screen).toHavePathname('/profil/identite');
  });

  it("n'annonce pas la vérification comme à faire quand elle est faite", async () => {
    simulerApi({
      ...SANS_OPERATION,
      'GET /v1/portefeuille': [200, VIDE],
      'GET /v1/compte': [200, { ...COMPTE, niveauVerification: 1 }],
    });
    await ouvrir();
    expect(await screen.findByText('2 sur 3')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Commencer : Vérifier votre identité' })).toBeNull();
  });

  it('hors connexion, date les données et bloque les opérations', async () => {
    simulerApi();
    await ouvrir();
    await screen.findByText('100,00');
    await act(() => onlineManager.setOnline(false));
    expect(screen.getByText('100,00')).toBeOnTheScreen();
    expect(screen.getByText(/^Hors connexion · données du \d\d:\d\d$/)).toBeOnTheScreen();
    expect(screen.getByText(/^Mis à jour à \d\d:\d\d$/)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Acheter' })).toBeDisabled();
  });

  it("explique une lecture impossible et permet de réessayer", async () => {
    let panne = true;
    simulerApi({
      'GET /v1/portefeuille': () => (panne ? erreur(403, 'INCONNUE') : [200, portefeuille]),
    });
    await ouvrir();
    expect(await screen.findByText(ERREURS.INCONNUE)).toBeOnTheScreen();
    panne = false;
    await appuyer('button', 'Réessayer');
    expect(await screen.findByText('100,00')).toBeOnTheScreen();
  });
});

describe("devise d'affichage", () => {
  it("ne propose que les devises avec un taux et enregistre le choix", async () => {
    let codeDevise = 'USD';
    const appels = simulerApi({
      'GET /v1/portefeuille': () => [
        200,
        codeDevise === 'USD' ? portefeuille : { ...portefeuille, codeDevise, valeurTotale: '240000', equivalentLocal: null },
      ],
      'PATCH /v1/compte/preferences': ({ corps }) => {
        codeDevise = corps?.codeDeviseAffichage as string;
        return [200, COMPTE];
      },
    });
    await ouvrir('/portefeuille');
    await appuyer('button', "Devise d'affichage : USD");
    expect(await screen.findByRole('radio', { name: 'Dollar américain, USD' })).toBeChecked();
    expect(screen.queryByRole('radio', { name: /GNF/ })).toBeNull();
    await appuyer('radio', 'Franc congolais, CDF');
    expect(await screen.findByText('240\u202f000')).toBeOnTheScreen();
    expect(appels.filter(({ route }) => route.startsWith('PATCH'))).toHaveLength(1);
  });

  it("garde la feuille ouverte et dit pourquoi le choix est refusé", async () => {
    simulerApi({ 'PATCH /v1/compte/preferences': erreur(422, 'DEVISE_INDISPONIBLE') });
    await ouvrir('/portefeuille');
    await appuyer('button', "Devise d'affichage : USD");
    await appuyer('radio', 'Franc congolais, CDF');
    expect(await screen.findByText("Cette devise n'est pas disponible pour le moment.")).toBeOnTheScreen();
  });
});

describe('marchés', () => {
  it('filtre, cherche et propose une issue quand rien ne correspond', async () => {
    simulerApi();
    await ouvrir('/marches');
    expect(await screen.findByRole('button', { name: /^Solana, SOL, suivi seulement/ })).toBeOnTheScreen();
    await appuyer('tab', 'Favoris');
    expect(screen.queryByRole('button', { name: /^Tron, / })).toBeNull();

    await fireEvent.changeText(screen.getByLabelText('Rechercher une crypto'), 'pepe');
    expect(await screen.findByText('Aucun résultat pour « pepe »')).toBeOnTheScreen();
    await appuyer('button', 'BTC');
    expect(await screen.findByRole('button', { name: /^Bitcoin, / })).toBeOnTheScreen();
  });

  it("montre le détail et n'autorise que ce qui est ouvert", async () => {
    simulerApi();
    await ouvrir('/marches/eth');
    expect(await screen.findByText('ETH · disponible à l\'achat')).toBeOnTheScreen();
    expect(screen.getByText('#2')).toBeOnTheScreen();
    expect(screen.getByText('Indisponible')).toBeOnTheScreen();
    await appuyer('button', 'Acheter');
    expect(screen).toHavePathname('/echanger/acheter');
  });

  it("explique qu'une crypto est seulement suivie", async () => {
    simulerApi({
      'GET /v1/marches/ETH': [200, { ...DETAIL_ETH, achatActif: false, venteActive: false }],
      'GET /v1/marches/ETH/historique': [200, { donnees: [] }],
    });
    await ouvrir('/marches/ETH');
    expect(await screen.findByText(/n'est pas encore proposé à l'achat/)).toBeOnTheScreen();
    expect(await screen.findByText('Pas encore de graphique')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Acheter' })).toBeNull();
    await appuyer('button', 'Voir les cryptos disponibles');
    expect(screen).toHavePathname('/marches');
  });

  it("ajoute un favori aussitôt et revient en arrière si l'API refuse", async () => {
    let repondre = () => {};
    const attente = new Promise<void>((resoudre) => (repondre = resoudre));
    simulerApi({
      'GET /v1/favoris': [200, { donnees: [] }],
      'PUT /v1/favoris/ETH': async () => {
        await attente;
        return erreur(503, 'SERVICE_INDISPONIBLE');
      },
    });
    await ouvrir('/marches/ETH');
    await appuyer('switch', 'Ethereum dans vos favoris');
    const etoile = () => screen.getByRole('switch', { name: 'Ethereum dans vos favoris' });
    await waitFor(() => expect(etoile()).toBeChecked());
    repondre();
    await waitFor(() => expect(etoile()).not.toBeChecked());
  });
});

describe('portefeuille', () => {
  it("ne liste que les cryptos détenues et ouvre leur détail", async () => {
    simulerApi();
    await ouvrir('/portefeuille');
    expect(await screen.findByRole('button', { name: /^Tether, 100,00 USDT, \+ 30,00 en attente/ })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /^Bitcoin, / })).toBeNull();
    expect(screen.getByText('4,15\u00a0$ disponibles · 83 filleuls')).toBeOnTheScreen();

    await appuyer('button', /^Tether, /);
    expect(screen).toHavePathname('/portefeuille/actif/USDT');
    expect(await screen.findByText("En cours d'opération")).toBeOnTheScreen();
    expect(screen.getByText('30,00\u00a0USDT')).toBeOnTheScreen();
  });

  it('propose de déposer ou acheter quand il est vide', async () => {
    simulerApi({ ...SANS_OPERATION, 'GET /v1/portefeuille': [200, VIDE] });
    await ouvrir('/portefeuille');
    expect(await screen.findByText('Votre portefeuille est vide')).toBeOnTheScreen();
    expect(screen.queryByText('Activité récente')).toBeNull();
  });
});

describe('activité', () => {
  const nombre = () => screen.getAllByRole('button', { name: /USDT|BTC/ }).length;

  it('regroupe par date et lit la suite en approchant du bas', async () => {
    const appels = simulerApi();
    await ouvrir('/portefeuille/activite');
    expect(await screen.findByRole('button', { name: /^Achat USDT, Airtel Money, .*En vérification$/ })).toBeOnTheScreen();
    expect(nombre()).toBe(20);
    await fireEvent.scroll(screen.getByTestId('defilement'), {
      nativeEvent: {
        contentOffset: { x: 0, y: 1000 },
        contentSize: { width: 400, height: 1500 },
        layoutMeasurement: { width: 400, height: 800 },
      },
    });
    await waitFor(() => expect(nombre()).toBe(OPERATIONS.length));
    expect(appels.filter(({ adresse }) => adresse.searchParams.has('curseur'))).toHaveLength(1);
  });

  it('filtre avec la feuille, puis retire un filtre à la fois', async () => {
    simulerApi();
    await ouvrir('/portefeuille/activite');
    await appuyer('button', 'Filtrer');
    const feuille = async (nom: string) => {
      const boutons = await screen.findAllByRole('button', { name: nom });
      await fireEvent.press(boutons[boutons.length - 1]!);
    };
    await feuille('Achats');
    await feuille('Conversions');
    await feuille('Annulés ou échoués');
    await appuyer('button', 'Voir 2 opérations');
    await waitFor(() => expect(nombre()).toBe(2));

    await appuyer('button', 'Retirer le filtre Annulés ou échoués');
    await waitFor(() => expect(nombre()).toBe(4));
  });

  it("dit qu'aucune opération ne correspond et efface les filtres", async () => {
    simulerApi(SANS_OPERATION);
    await ouvrir('/portefeuille/activite?symbole=DOGE');
    expect(await screen.findByText('Aucune opération trouvée')).toBeOnTheScreen();
    await appuyer('button', 'Effacer les filtres');
    expect(await screen.findByText('Aucune opération')).toBeOnTheScreen();
  });

  it('cherche une opération par sa référence', async () => {
    simulerApi();
    await ouvrir('/portefeuille/activite');
    await appuyer('button', 'Référence ou crypto');
    await fireEvent.changeText(screen.getByLabelText('Référence ou crypto'), 'ce-477');
    await act(() => jest.advanceTimersByTimeAsync(400));
    await waitFor(() => expect(nombre()).toBe(1));
  });
});

describe("détail d'une opération", () => {
  it("montre l'étape en cours, la suivante et les montants figés", async () => {
    simulerApi();
    await ouvrir('/portefeuille/operation/CE-48213');
    expect(await screen.findByText('Ordre créé')).toBeOnTheScreen();
    expect(screen.getByText(/^Depuis le /)).toBeOnTheScreen();
    expect(screen.getByText('Envoi des USDT')).toBeOnTheScreen();
    expect(screen.getByText('Total payé')).toBeOnTheScreen();
    expect(screen.getByText('52,50\u00a0USD')).toBeOnTheScreen();
    expect(screen.getByText('TQn9Y2…Kx7LpD')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: "Recommencer l'achat" })).toBeNull();
    expect(screen.getByRole('button', { name: "Contacter l'assistance" })).toBeOnTheScreen();
  });

  it('un achat annulé dit quoi faire si le client a payé', async () => {
    simulerApi();
    await ouvrir('/portefeuille/operation/ce-47811');
    expect(await screen.findByText(/Si vous avez payé malgré tout/)).toBeOnTheScreen();
    expect(screen.getByText('Total qui était à payer')).toBeOnTheScreen();
    await appuyer('button', "Recommencer l'achat");
    expect(screen).toHavePathname('/echanger/acheter');
  });

  it("signale en clair une opération qui n'existe pas", async () => {
    simulerApi({ 'GET /v1/operations/CE-00000': erreur(404, 'RESSOURCE_INTROUVABLE') });
    await ouvrir('/portefeuille/operation/CE-00000');
    expect(await screen.findByText(ERREURS.RESSOURCE_INTROUVABLE)).toBeOnTheScreen();
  });
});
