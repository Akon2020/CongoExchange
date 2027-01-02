import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { launchImageLibraryAsync } from 'expo-image-picker';
import { listerEtapes, lirePrecision } from '@/features/operations/etapes';
import { usePreferences } from '@/services/preferences';
import { clientRequetes } from '@/services/reseau';
import { fermerSession } from '@/services/session';
import { detail, etape, ilYA } from './actifsSimules';
import { connecter, simulerApi, type Routes } from './apiSimulee';
import { compteMobileMoney, COMPTES, EN_COURS, type Operation } from './echangesSimules';

async function ouvrir(initialUrl: string) {
  await renderRouter('./app', { initialUrl });
  await act(() => jest.advanceTimersByTimeAsync(50));
}
const appuyer = async (role: 'button' | 'radio', name: string | RegExp) =>
  fireEvent.press(await screen.findByRole(role, { name }));
const remplir = async (libelle: string, valeur: string) =>
  fireEvent.changeText(await screen.findByLabelText(libelle), valeur);

/** Garde l'état d'une opération : une action la change, la lecture suivante le montre. */
function suivre(depart: Operation, actions: Record<string, () => Partial<Operation>> = {}) {
  let courante = depart;
  const chemin = `/v1/operations/${depart.reference}`;
  const envois: [string, unknown][] = [];
  const routes: Routes = { [`GET ${chemin}`]: () => [200, courante] };
  for (const [action, changer] of Object.entries(actions)) {
    routes[`POST ${chemin}/${action}`] = ({ corps, image }) => {
      envois.push([action, image ? 'image' : corps]);
      courante = { ...courante, ...changer() };
      return [200, courante];
    };
  }
  simulerApi(routes);
  return envois;
}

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

describe('étapes', () => {
  const resumer = (operation: Operation) => listerEtapes(operation).map(({ statut, etat }) => `${statut}:${etat}`);

  it('annonce la suite, sans répéter un statut gardé par un message', () => {
    const verification = etape('enVerification', 3);
    const message = { ...verification, auteur: 'membre' as const, commentaire: 'Montant illisible.' };
    const achat = detail('CE-48213', {
      etapes: [etape('initie', 9), etape('enAttentePaiement', 9), verification, message],
    });
    expect(resumer(achat)).toEqual(['initie:faite', 'enVerification:enCours', 'termine:aVenir']);
    expect(lirePrecision(achat)).toBe('Montant illisible.');
    expect(lirePrecision({ ...achat, statut: 'termine' })).toBeNull();
  });

  it('arrête la liste sur un échec', () => {
    const annulee = detail('CE-47811', { etapes: [etape('initie', 9), etape('annule', 1)] });
    expect(resumer(annulee)).toEqual(['initie:faite', 'annule:echec']);
  });
});

describe('payer un achat', () => {
  const ADRESSE = '/portefeuille/operation/CE-48300';
  const declare = () => ({
    statut: 'paiementDeclare' as const,
    etapes: [etape('initie', 2), etape('enAttentePaiement', 2), etape('paiementDeclare', 0)],
  });

  it('donne le montant, le numéro, les consignes et le délai, puis déclare le paiement', async () => {
    const envois = suivre(EN_COURS.achat, {
      preuve: () => ({ paiement: { ...EN_COURS.achat.paiement!, preuveEnvoyee: true } }),
      paiement: declare,
    });
    await ouvrir(ADRESSE);
    expect(await screen.findByText('Ordre n° CE-48300')).toBeOnTheScreen();
    expect(screen.getByText(/^14:\d\d restantes$/)).toBeOnTheScreen();
    expect(screen.getByText('+243 99 000 0210')).toBeOnTheScreen();
    expect(screen.getByText(/Composez \*501#, puis envoyez/)).toBeOnTheScreen();
    expect(screen.queryByText(/\{\{/)).toBeNull();

    jest
      .mocked(launchImageLibraryAsync)
      .mockResolvedValueOnce({ canceled: false, assets: [{ uri: 'file:///recu', width: 1, height: 1 }] });
    await appuyer('button', 'Joindre une capture (facultatif)');
    expect(await screen.findByText('Capture jointe')).toBeOnTheScreen();
    await remplir('Identifiant de la transaction (facultatif)', 'PP240603.0912.A1');
    await appuyer('button', 'Envoyer la référence');
    expect(await screen.findByRole('header', { name: 'Paiement déclaré' })).toBeOnTheScreen();
    expect(envois).toEqual([
      ['preuve', 'image'],
      ['paiement', { idTransaction: 'PP240603.0912.A1' }],
    ]);
  });

  it('accepte un paiement déclaré sans identifiant', async () => {
    const envois = suivre(EN_COURS.achat, { paiement: declare });
    await ouvrir(ADRESSE);
    await appuyer('button', "J'ai payé");
    expect(await screen.findByRole('header', { name: 'Paiement déclaré' })).toBeOnTheScreen();
    expect(envois).toEqual([['paiement', {}]]);
  });

  it("confirme l'annulation", async () => {
    const envois = suivre(EN_COURS.achat, {
      annulation: () => ({ statut: 'annule', etapes: [etape('initie', 2), etape('annule', 0)] }),
    });
    await ouvrir(ADRESSE);
    await appuyer('button', 'Annuler la commande');
    expect(await screen.findByText('Annuler la commande ?')).toBeOnTheScreen();
    expect(envois).toHaveLength(0);
    const [, confirmer] = screen.getAllByRole('button', { name: 'Annuler la commande' });
    await fireEvent.press(confirmer!);
    await waitFor(() => expect(envois).toEqual([['annulation', undefined]]));
    expect(await screen.findAllByText('Annulé')).not.toHaveLength(0);
  });
});

it("une vente donne l'adresse et reçoit le TXID", async () => {
  const envois = suivre(EN_COURS.vente, {
    paiement: () => ({ statut: 'paiementDeclare', etapes: [etape('initie', 2), etape('paiementDeclare', 0)] }),
  });
  await ouvrir('/portefeuille/operation/CE-48301');
  expect(await screen.findByLabelText("QR code de l'adresse")).toBeOnTheScreen();
  expect(screen.getByText(/Un envoi sur un autre réseau est perdu/)).toBeOnTheScreen();
  await remplir('Identifiant de transaction, TXID (facultatif)', 'ab'.repeat(32));
  await appuyer('button', "J'ai envoyé les USDT");
  expect(await screen.findByRole('header', { name: 'Vente déclarée' })).toBeOnTheScreen();
  expect(envois).toEqual([['paiement', { txid: 'ab'.repeat(32) }]]);
});

it("montre le message de l'équipe et laisse compléter le paiement", async () => {
  const message = { ...etape('enVerification', 1), auteur: 'membre' as const, commentaire: 'Envoyez le reçu complet.' };
  const achat = { ...EN_COURS.achat, statut: 'enVerification' as const, etapes: [etape('initie', 9), message] };
  const envois = suivre(achat, { paiement: () => ({}) });
  await ouvrir('/portefeuille/operation/CE-48300');
  expect(await screen.findByText(/Envoyez le reçu complet\./)).toBeOnTheScreen();
  await appuyer('button', 'Compléter mon paiement');
  await remplir('Identifiant de la transaction (facultatif)', 'PP1');
  await appuyer('button', 'Envoyer');
  await waitFor(() => expect(envois).toEqual([['paiement', { idTransaction: 'PP1' }]]));
});

it("un envoi reçu montre l'expéditeur, sans les frais", async () => {
  suivre(detail('CE-47431', { estRecu: true, montantRecu: '20', tiers: 'Paul M.' }));
  await ouvrir('/portefeuille/operation/CE-47431');
  expect(await screen.findByText('Expéditeur')).toBeOnTheScreen();
  expect(screen.getByText('Paul M.')).toBeOnTheScreen();
  expect(screen.queryByText(/^Frais/)).toBeNull();
});

it('le code de retrait peut être renvoyé après son délai', async () => {
  const envois = suivre({ ...EN_COURS.retrait, dateCreation: ilYA(2) });
  const appels = simulerApi({
    'GET /v1/operations/CE-48302': [200, { ...EN_COURS.retrait, dateCreation: ilYA(2) }],
    'POST /v1/operations/CE-48302/code': [200, { secondesAvantRenvoi: 60 }],
  });
  await ouvrir('/portefeuille/operation/CE-48302');
  await appuyer('button', 'Renvoyer le code');
  expect(await screen.findByText(/^Renvoyer le code dans /)).toBeOnTheScreen();
  expect(appels.filter(({ route }) => route.endsWith('/code'))).toHaveLength(1);
  expect(envois).toHaveLength(0);
});

describe('comptes Mobile Money', () => {
  it('remplace un numéro : ajout, choix par défaut, puis retrait', async () => {
    let comptes = COMPTES;
    const nouveau = compteMobileMoney('3', 'airtel', '+243 •••• 777', false);
    const appels = simulerApi({
      'GET /v1/comptes-mobile-money': () => [200, { donnees: comptes }],
      'POST /v1/comptes-mobile-money/codes': [200, { numero: '+243970000777', secondesAvantRenvoi: 60 }],
      'POST /v1/comptes-mobile-money': () => {
        comptes = [...comptes, nouveau];
        return [201, { donnees: comptes }];
      },
      'POST /v1/comptes-mobile-money/3/par-defaut': () => [200, { donnees: comptes }],
      'DELETE /v1/comptes-mobile-money/1': () => {
        comptes = comptes.filter(({ idCompteMobileMoney }) => idCompteMobileMoney !== '1');
        return [200, { donnees: comptes }];
      },
    });
    await ouvrir('/profil/mobile-money');
    await appuyer('button', /Airtel Money/);
    await appuyer('button', 'Changer le numéro');
    await remplir('Nouveau numéro', '970 000 777');
    await appuyer('button', 'Recevoir le code');
    await remplir('Code à 6 chiffres', '123456');
    await appuyer('button', 'Confirmer le numéro');
    expect(await screen.findByText(/\+243 •••• 777/)).toBeOnTheScreen();
    await waitFor(() => expect(screen.queryByText(/\+243 •••• 412/)).toBeNull());
    const modifications = appels.map(({ route }) => route).filter((route) => !route.startsWith('GET'));
    expect(modifications).toEqual([
      'POST /v1/comptes-mobile-money/codes',
      'POST /v1/comptes-mobile-money',
      'POST /v1/comptes-mobile-money/3/par-defaut',
      'DELETE /v1/comptes-mobile-money/1',
    ]);
  });

  it('demande une confirmation avant de supprimer', async () => {
    const appels = simulerApi({
      'DELETE /v1/comptes-mobile-money/2': [200, { donnees: COMPTES.slice(0, 1) }],
    });
    await ouvrir('/profil/mobile-money');
    await appuyer('button', /Orange Money/);
    await appuyer('button', 'Supprimer le numéro');
    expect(await screen.findByText(/Ce numéro ne sera plus proposé/)).toBeOnTheScreen();
    expect(appels.some(({ route }) => route.startsWith('DELETE'))).toBe(false);
    await appuyer('button', 'Supprimer le numéro');
    await waitFor(() => expect(screen.queryByText(/^Orange Money/)).toBeNull());
  });
});
