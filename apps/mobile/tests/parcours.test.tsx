import * as LocalAuthentication from 'expo-local-authentication';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { AppState } from 'react-native';
import { coffre } from '@/services/coffre';
import { usePreferences } from '@/services/preferences';
import { clientRequetes } from '@/services/reseau';
import { fermerSession, reglerBiometrie, useSession } from '@/services/session';
import { demarrerSession } from '@/services/verrouillage';
import { COMPTE, connecter, erreur, SECURITE, SESSION, simulerApi } from './apiSimulee';

async function ouvrir(initialUrl = '/') {
  await renderRouter('./app', { initialUrl });
  // L'application lit d'abord la session. renderRouter utilise des horloges simulées.
  await act(() => jest.advanceTimersByTimeAsync(50));
}
const appuyer = async (role: string, name: string | RegExp) =>
  fireEvent.press(await screen.findByRole(role as 'button', { name }));
const saisir = async (libelle: string, valeur: string) =>
  fireEvent.changeText(await screen.findByLabelText(libelle), valeur);

beforeAll(async () => {
  simulerApi();
  await ouvrir();
}, 180_000);

beforeEach(async () => {
  AppState.currentState = 'active';
  simulerApi();
  await act(() => fermerSession());
  await coffre.effacer('email');
  clientRequetes.clear();
  usePreferences.setState({ theme: 'clair', langue: 'fr', presentationVue: true });
});

describe('premier lancement', () => {
  it('montre la présentation une seule fois, avant tout autre écran', async () => {
    usePreferences.setState({ presentationVue: false });
    await ouvrir('/connexion');
    expect(screen).toHavePathname('/presentation');
    await appuyer('button', 'Passer');
    await appuyer('button', "J'ai déjà un compte");
    await waitFor(() => expect(screen).toHavePathname('/connexion'));
    expect(usePreferences.getState().presentationVue).toBe(true);
  });
});

describe('accès', () => {
  it('garde les écrans du compte fermés sans session', async () => {
    await ouvrir('/profil/securite');
    expect(await screen.findByText('Bon retour')).toBeOnTheScreen();
    expect(screen.queryByText('Appareils connectés')).toBeNull();
  });
});

describe('connexion', () => {
  it("ouvre l'accueil et garde seulement l'email sur demande", async () => {
    const appels = simulerApi({ 'POST /v1/auth/connexion': [200, SESSION] });
    await ouvrir('/connexion');
    await saisir('Adresse email', ' Roland@Exemple.test ');
    await saisir('Mot de passe', 'Kivu2026');
    await appuyer('button', 'Se connecter');
    expect(await screen.findByRole('tab', { name: 'Accueil' })).toBeOnTheScreen();
    const envoi = appels.find(({ route }) => route === 'POST /v1/auth/connexion');
    expect(envoi?.corps).toMatchObject({ motDePasse: 'Kivu2026' });
    expect(String(envoi?.corps?.email).trim().toLowerCase()).toBe('roland@exemple.test');
    expect((await coffre.lire('email'))?.toLowerCase()).toBe('roland@exemple.test');
  });

  it('annonce les essais restants avant le blocage', async () => {
    simulerApi({
      'POST /v1/auth/connexion': erreur(401, 'IDENTIFIANTS_INVALIDES', { essaisRestants: 1, dureeBlocageMinutes: 15 }),
    });
    await ouvrir('/connexion');
    await saisir('Adresse email', 'roland@exemple.test');
    await saisir('Mot de passe', 'faux');
    await appuyer('button', 'Se connecter');
    expect(await screen.findByText(/Il vous reste 1 essai avant un blocage de 15 minutes/)).toBeOnTheScreen();
    expect(useSession.getState().etat).toBe('absente');
  });

  it("demande le code de l'application, ou un code de secours", async () => {
    const appels = simulerApi({
      'POST /v1/auth/connexion': [
        200,
        { etape: 'totp', jetonEtape: 'etape-1', destination: null, secondesAvantRenvoi: null, dateExpiration: '2099-01-01T00:00:00.000Z' },
      ],
      'POST /v1/auth/connexion/validation': [200, SESSION],
    });
    await ouvrir('/connexion');
    await saisir('Adresse email', 'roland@exemple.test');
    await saisir('Mot de passe', 'Kivu2026');
    await appuyer('button', 'Se connecter');
    expect(await screen.findByText('Validation en deux étapes')).toBeOnTheScreen();
    await appuyer('button', 'Utiliser un code de secours');
    await saisir('Code de secours', 'ABCD-2345');
    await appuyer('button', 'Vérifier');
    expect(await screen.findByRole('tab', { name: 'Accueil' })).toBeOnTheScreen();
    expect(appels.find(({ route }) => route.endsWith('/validation'))?.corps).toMatchObject({
      jetonEtape: 'etape-1',
      code: 'ABCD-2345',
    });
  });
});

describe('inscription', () => {
  it("refuse une étape incomplète avant d'appeler l'API", async () => {
    const appels = simulerApi();
    await ouvrir('/inscription');
    await appuyer('button', 'Continuer');
    expect((await screen.findAllByText('Ce champ est obligatoire.')).length).toBeGreaterThan(0);
    expect(appels.filter(({ route }) => route.startsWith('POST'))).toEqual([]);
  });

  it("crée le compte, vérifie l'email et souhaite la bienvenue", async () => {
    const appels = simulerApi({
      'POST /v1/auth/inscription': [
        201,
        {
          etape: 'verificationEmail',
          jetonEtape: 'etape-1',
          destination: 'r•••••@exemple.test',
          secondesAvantRenvoi: 60,
          dateExpiration: '2099-01-01T00:00:00.000Z',
        },
      ],
      'POST /v1/auth/inscription/verification': [200, SESSION],
    });
    await ouvrir('/inscription');
    await saisir('Prénom', 'Roland');
    await saisir('Nom', 'Rugenge');
    await saisir('Adresse email', 'roland@exemple.test');
    await saisir('Mot de passe', 'Kivu2026');
    await appuyer('button', 'Continuer');
    await appuyer('button', /^Pays de résidence/);
    await appuyer('radio', /Congo \(RDC\)/);
    await saisir('Numéro de téléphone', '812 345 678');
    await appuyer('checkbox', /conditions/i);
    await appuyer('button', 'Recevoir le code de vérification');
    await saisir('Code à 6 chiffres', '123456');
    await appuyer('button', 'Vérifier');
    expect(await screen.findByText('Votre compte est prêt')).toBeOnTheScreen();
    expect(appels.find(({ route }) => route === 'POST /v1/auth/inscription')?.corps).toMatchObject({
      prenom: 'Roland',
      nom: 'Rugenge',
      email: 'roland@exemple.test',
      pays: 'cd',
      telephone: expect.stringContaining('812'),
      accepteConditions: true,
      langue: 'fr',
    });
    expect(appels.find(({ route }) => route.endsWith('/verification'))?.corps).toEqual({
      jetonEtape: 'etape-1',
      code: '123456',
    });
    await appuyer('button', 'Plus tard');
    expect(await screen.findByRole('tab', { name: 'Accueil' })).toBeOnTheScreen();
  });
});

describe('profil', () => {
  it('demande une confirmation avant la déconnexion', async () => {
    await connecter();
    await ouvrir('/profil');
    expect(await screen.findByText('Roland Rugenge')).toBeOnTheScreen();
    expect(screen.getByText('Non vérifié')).toBeOnTheScreen();
    await appuyer('button', 'Se déconnecter');
    expect(screen.getByText('Se déconnecter ?')).toBeOnTheScreen();
    expect(useSession.getState().etat).toBe('ouverte');
    const [, confirmer] = screen.getAllByRole('button', { name: 'Se déconnecter' });
    if (!confirmer) throw new Error('Le dialogue doit proposer de se déconnecter.');
    await fireEvent.press(confirmer);
    expect(await screen.findByText('Bon retour')).toBeOnTheScreen();
  });

  it("propose un nouvel essai quand le compte n'a pas pu être lu", async () => {
    await connecter();
    simulerApi({ 'GET /v1/compte': erreur(422, 'VALIDATION') });
    await ouvrir('/profil');
    const reessayer = await screen.findByRole('button', { name: 'Réessayer' });
    simulerApi({ 'GET /v1/compte': [200, COMPTE] });
    await fireEvent.press(reessayer);
    expect(await screen.findByText('Roland Rugenge')).toBeOnTheScreen();
  });
});

describe('sécurité', () => {
  const sessions = {
    donnees: [
      { idSession: '1', nomAppareil: 'iPhone', plateforme: 'ios', ville: null, dateDerniereActivite: '2026-12-27T10:00:00.000Z', estCourante: true },
      { idSession: '2', nomAppareil: 'Chrome sur Windows', plateforme: 'web', ville: null, dateDerniereActivite: '2026-12-26T10:00:00.000Z', estCourante: false },
    ],
  };

  it('confirme avant de limiter le compte à un seul appareil', async () => {
    await connecter();
    const appels = simulerApi({
      'GET /v1/compte/sessions': [200, sessions],
      'PATCH /v1/compte/securite': [200, { ...SECURITE, autoriseMultiAppareils: false }],
    });
    await ouvrir('/profil/securite');
    const reglage = await screen.findByRole('switch', { name: /^Connexion multi-appareils/ });
    await fireEvent.press(reglage);
    expect(appels.some(({ route }) => route.startsWith('PATCH'))).toBe(false);
    await appuyer('button', 'Annuler');

    await fireEvent.press(screen.getByRole('switch', { name: /^Connexion multi-appareils/ }));
    await appuyer('button', 'Garder cet appareil seulement');
    await waitFor(() =>
      expect(appels.find(({ route }) => route.startsWith('PATCH'))?.corps).toEqual({ autoriseMultiAppareils: false }),
    );
  });

  it('retire un autre appareil, jamais celui qui est utilisé', async () => {
    await connecter();
    const appels = simulerApi({
      'GET /v1/compte/sessions': [200, sessions],
      'DELETE /v1/compte/sessions/2': [204],
    });
    await ouvrir('/profil/securite');
    expect(await screen.findByText('Chrome sur Windows')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /Retirer.*iPhone/ })).toBeNull();
    await appuyer('button', /Retirer.*Chrome sur Windows/);
    await waitFor(() => expect(appels.some(({ route }) => route === 'DELETE /v1/compte/sessions/2')).toBe(true));
  });

  it("active la biométrie seulement après une reconnaissance réussie", async () => {
    await connecter();
    await ouvrir('/profil/securite');
    await screen.findByRole('switch', { name: /biométrique/ });
    const reglage = () => screen.getByRole('switch', { name: /biométrique/ });
    await waitFor(() => expect(reglage()).toBeEnabled());
    jest.mocked(LocalAuthentication.authenticateAsync).mockResolvedValueOnce({ success: false, error: 'user_cancel' });
    await fireEvent.press(reglage());
    await waitFor(() => expect(reglage()).toBeEnabled());
    expect(useSession.getState().biometrie).toBe(false);

    await fireEvent.press(reglage());
    await waitFor(() => expect(useSession.getState().biometrie).toBe(true));
    expect(jest.mocked(LocalAuthentication.authenticateAsync)).toHaveBeenLastCalledWith(
      expect.objectContaining({ disableDeviceFallback: true, biometricsSecurityLevel: 'strong' }),
    );
  });
});

describe('verrouillage', () => {
  it('cache le contenu tant que la biométrie est refusée, puis le rend', async () => {
    await connecter();
    await reglerBiometrie(true);
    jest.mocked(LocalAuthentication.authenticateAsync).mockResolvedValueOnce({ success: false, error: 'user_cancel' });
    await act(() => demarrerSession(true));
    await ouvrir();
    expect(useSession.getState().verrouillee).toBe(true);
    await appuyer('button', /Déverrouiller/);
    await waitFor(() => expect(useSession.getState().verrouillee).toBe(false));
  });

  it('mot de passe : ferme la session et passe par la connexion', async () => {
    await connecter();
    await reglerBiometrie(true);
    jest.mocked(LocalAuthentication.authenticateAsync).mockResolvedValueOnce({ success: false, error: 'lockout' });
    await act(() => demarrerSession(true));
    await ouvrir();
    await appuyer('button', 'Utiliser mon mot de passe');
    expect(await screen.findByText('Bon retour')).toBeOnTheScreen();
    expect(useSession.getState().etat).toBe('absente');
  });
});
