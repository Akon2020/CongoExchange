import { launchImageLibraryAsync } from 'expo-image-picker';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { erreursApi as ERREURS } from '@/i18n/fr.json';
import { effacerFichier } from '@/services/fichiers';
import { usePreferences } from '@/services/preferences';
import { clientRequetes } from '@/services/reseau';
import { fermerSession } from '@/services/session';
import { COMPTE, connecter, erreur, IDENTITE, simulerApi, type Routes } from './apiSimulee';
import { permission, prendre } from './cameraSimulee';

const AUTORISEE = { granted: true, status: 'granted', canAskAgain: true };
const DEMANDE = {
  typeDocument: 'carteElecteur',
  niveauDemande: 1,
  statut: 'enAttente',
  motif: null,
  dateSoumission: '2026-12-28T08:00:00.000Z',
  dateDecision: null,
};
const EN_ATTENTE = { ...IDENTITE, etat: 'enAttente', demande: DEMANDE };
const image = (idFichier: string): Routes[string] => [201, { idFichier }];
const IMAGES: Routes = {
  'POST /v1/identite/images/recto': image('101'),
  'POST /v1/identite/images/verso': image('102'),
  'POST /v1/identite/images/selfie': image('103'),
};

async function ouvrir(initialUrl = '/profil/identite') {
  await renderRouter('./app', { initialUrl });
  await act(() => jest.advanceTimersByTimeAsync(50));
}
const appuyer = async (role: 'button' | 'radio' | 'switch', name: string | RegExp) =>
  fireEvent.press(await screen.findByRole(role, { name }));
const photographier = async () => {
  await appuyer('button', 'Prendre la photo');
  await appuyer('button', 'Utiliser cette photo');
};
const allerAuxPhotos = async () => {
  await ouvrir();
  await appuyer('button', 'Commencer');
  await appuyer('button', 'Continuer');
};

beforeAll(async () => {
  simulerApi();
  await ouvrir('/');
}, 180_000);

beforeEach(async () => {
  jest.clearAllMocks();
  permission.actuelle = AUTORISEE;
  permission.apresDemande = AUTORISEE;
  clientRequetes.clear();
  await act(() => fermerSession());
  await act(async () => {
    await connecter();
    usePreferences.setState({ theme: 'clair', langue: 'fr', presentationVue: true, soldesMasques: false });
  });
});

it('envoie le recto, le verso et le selfie, puis montre le suivi', async () => {
  const appels = simulerApi({ ...IMAGES, 'POST /v1/identite/demandes': [201, EN_ATTENTE] });
  await ouvrir();
  expect(await screen.findByText('En 24 h ouvrées en général')).toBeOnTheScreen();
  await appuyer('button', 'Commencer');
  expect(await screen.findByRole('button', { name: /^Pays d'émission, Congo/ })).toBeOnTheScreen();
  await appuyer('button', 'Continuer');

  expect(await screen.findByText("Recto de la carte d'électeur")).toBeOnTheScreen();
  expect(screen.getByTestId('camera-back')).toBeOnTheScreen();
  await appuyer('switch', 'Lampe');
  expect(screen.getByTestId('camera-back-lampe')).toBeOnTheScreen();
  await photographier();
  expect(await screen.findByText("Verso de la carte d'électeur")).toBeOnTheScreen();
  await photographier();
  expect(await screen.findByText("Placez votre visage dans l'ovale")).toBeOnTheScreen();
  expect(screen.getByTestId('camera-front')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Choisir une photo' })).toBeNull();
  await photographier();

  expect(await screen.findByText('Documents envoyés')).toBeOnTheScreen();
  const envoyee = appels.find(({ route }) => route === 'POST /v1/identite/images/recto');
  // La photo est réduite, envoyée telle quelle, puis effacée du téléphone.
  expect(Buffer.from(envoyee?.image ?? []).toString()).toBe('file:///photo-2000');
  expect(envoyee?.enTetes['Content-Type']).toBe('image/jpeg');
  expect(effacerFichier).toHaveBeenCalledWith('file:///photo');
  expect(effacerFichier).toHaveBeenCalledWith('file:///photo-2000');
  expect(appels.find(({ route }) => route === 'POST /v1/identite/demandes')?.corps).toEqual({
    typeDocument: 'carteElecteur',
    codePays: 'cd',
    fichiers: { recto: '101', verso: '102', selfie: '103' },
  });
});

it('un passeport se photographie en une page', async () => {
  simulerApi(IMAGES);
  await ouvrir();
  await appuyer('button', 'Commencer');
  await appuyer('radio', /^Passeport/);
  await appuyer('button', 'Continuer');
  expect(await screen.findByText('Page du passeport avec photo')).toBeOnTheScreen();
  await photographier();
  expect(await screen.findByText("Placez votre visage dans l'ovale")).toBeOnTheScreen();
});

it('une photo peut être reprise, ou choisie dans la galerie', async () => {
  const appels = simulerApi(IMAGES);
  await allerAuxPhotos();
  await appuyer('button', 'Prendre la photo');
  expect(await screen.findByText('Tout est lisible ?')).toBeOnTheScreen();
  await appuyer('button', 'Reprendre');
  expect(effacerFichier).toHaveBeenCalledWith('file:///photo-2000');
  expect(await screen.findByText("Recto de la carte d'électeur")).toBeOnTheScreen();

  jest.mocked(launchImageLibraryAsync).mockResolvedValueOnce({ canceled: true, assets: null });
  await appuyer('button', 'Choisir une photo');
  await waitFor(() => expect(launchImageLibraryAsync).toHaveBeenCalledTimes(1));
  expect(screen.queryByText('Tout est lisible ?')).toBeNull();

  jest
    .mocked(launchImageLibraryAsync)
    .mockResolvedValueOnce({ canceled: false, assets: [{ uri: 'file:///galerie', width: 1, height: 1 }] });
  await appuyer('button', 'Choisir une photo');
  await appuyer('button', 'Utiliser cette photo');
  await screen.findByText("Verso de la carte d'électeur");
  const images = appels.filter(({ image: contenu }) => contenu);
  expect(images.map(({ image: contenu }) => Buffer.from(contenu ?? []).toString())).toEqual(['file:///galerie-2000']);
});

it('quitter la relecture efface la photo et revient au choix du document', async () => {
  const appels = simulerApi(IMAGES);
  await allerAuxPhotos();
  await appuyer('button', 'Prendre la photo');
  await screen.findByText('Tout est lisible ?');
  await appuyer('button', 'Fermer');
  expect(await screen.findByText('Choisissez votre document')).toBeOnTheScreen();
  expect(effacerFichier).toHaveBeenCalledWith('file:///photo-2000');
  expect(appels.some(({ image: contenu }) => contenu)).toBe(false);
});

it("une photo illisible s'explique sans quitter l'écran", async () => {
  simulerApi();
  prendre.mockRejectedValueOnce(new Error('caméra'));
  await allerAuxPhotos();
  await appuyer('button', 'Prendre la photo');
  expect(await screen.findByText("La photo n'a pas pu être lue. Recommencez.")).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Prendre la photo' })).toBeEnabled();
});

it("après un échec de la demande, les photos déjà reçues ne repartent pas", async () => {
  let essais = 0;
  const appels = simulerApi({
    ...IMAGES,
    'POST /v1/identite/demandes': () =>
      essais++ === 0 ? erreur(503, 'SERVICE_INDISPONIBLE') : [201, EN_ATTENTE],
  });
  await allerAuxPhotos();
  await photographier();
  await screen.findByText("Verso de la carte d'électeur");
  await photographier();
  await screen.findByText("Placez votre visage dans l'ovale");
  await photographier();
  expect(await screen.findByText(ERREURS.SERVICE_INDISPONIBLE)).toBeOnTheScreen();
  await appuyer('button', 'Utiliser cette photo');
  expect(await screen.findByText('Documents envoyés')).toBeOnTheScreen();
  expect(appels.filter(({ image: contenu }) => contenu)).toHaveLength(3);
});

it('sans autorisation, la galerie reste possible pour le document', async () => {
  permission.actuelle = { granted: false, status: 'undetermined', canAskAgain: true };
  permission.apresDemande = { granted: false, status: 'denied', canAskAgain: false };
  simulerApi();
  await allerAuxPhotos();
  expect(await screen.findByText("L'appareil photo n'est pas autorisé")).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Ouvrir les réglages' })).toBeOnTheScreen();
  expect(screen.getByRole('button', { name: 'Choisir une photo' })).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Prendre la photo' })).toBeNull();
});

it('un refus montre son motif et permet de recommencer', async () => {
  const demande = { ...DEMANDE, statut: 'refusee', motif: 'La photo du verso est floue.' };
  simulerApi({ 'GET /v1/identite': [200, { ...IDENTITE, etat: 'refusee', demande }] });
  await ouvrir();
  expect(await screen.findByText(/Motif : La photo du verso est floue\./)).toBeOnTheScreen();
  await appuyer('button', 'Renvoyer mes documents');
  expect(await screen.findByText('Choisissez votre document')).toBeOnTheScreen();
});

it('une identité vérifiée ne demande plus rien', async () => {
  const demande = { ...DEMANDE, statut: 'validee', dateDecision: '2026-12-28T09:00:00.000Z' };
  simulerApi({ 'GET /v1/identite': [200, { niveau: 1, etat: 'verifiee', demande }] });
  await ouvrir();
  expect(await screen.findByText('Votre identité est vérifiée depuis le 28 décembre 2026.')).toBeOnTheScreen();
  await appuyer('button', 'Retour au profil');
  expect(await screen.findByRole('header', { name: 'Profil' })).toBeOnTheScreen();
});

it('pendant la vérification, le profil ne la réclame plus', async () => {
  simulerApi({ 'GET /v1/compte': [200, COMPTE], 'GET /v1/identite': [200, EN_ATTENTE] });
  await ouvrir('/profil');
  expect(await screen.findByText('Vérification en cours')).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Vérifiez votre identité' })).toBeNull();
});
