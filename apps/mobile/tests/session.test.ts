import * as SecureStore from 'expo-secure-store';
import { api, lire } from '@/services/api/client';
import { coffre } from '@/services/coffre';
import { clientRequetes } from '@/services/reseau';
import { fermerSession, lireJetonAcces, reglerBiometrie, useSession } from '@/services/session';
import {
  controlerInactivite,
  definirDelaiInactivite,
  demarrerSession,
  deverrouiller,
  seDeconnecter,
  signalerActivite,
  suivreInactivite,
} from '@/services/verrouillage';
import { connecter, erreur, jetons, simulerApi } from './apiSimulee';

const MINUTE = 60_000;
const compte = () => lire(api.GET('/v1/compte'));
const vider = () => new Promise((suite) => setImmediate(suite));

let arreter: () => void;
beforeEach(async () => {
  jest.useFakeTimers({ doNotFake: ['setImmediate', 'nextTick', 'queueMicrotask'] });
  simulerApi();
  await fermerSession();
  arreter = suivreInactivite();
  definirDelaiInactivite(15);
});
afterEach(() => {
  arreter();
  clientRequetes.clear();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('jetons', () => {
  it("garde le jeton d'accès en mémoire seulement", async () => {
    await connecter();
    const ecrits = jest.mocked(SecureStore.setItemAsync).mock.calls.map(([, valeur]) => valeur).join(' ');
    expect(ecrits).toContain('rafraichissement-1');
    expect(ecrits).not.toContain('acces-1');
  });

  it('renouvelle une seule fois pour plusieurs requêtes refusées, puis les renvoie', async () => {
    await connecter();
    const appels = simulerApi({
      'GET /v1/compte': ({ enTetes }) =>
        enTetes.Authorization === 'Bearer acces-2' ? [200, { prenom: 'Roland' }] : erreur(401, 'NON_AUTHENTIFIE'),
      'POST /v1/auth/rafraichissement': [200, { jetons: jetons(2) }],
    });
    const reponses = await Promise.all([compte(), compte(), compte()]);
    expect(reponses).toEqual(Array(3).fill({ prenom: 'Roland' }));
    const renouvellements = appels.filter(({ route }) => route.endsWith('/rafraichissement'));
    expect(renouvellements).toHaveLength(1);
    expect(renouvellements[0]?.corps).toEqual({ jetonRafraichissement: 'rafraichissement-1' });
    expect(await coffre.lire('session')).toContain('rafraichissement-2');
  });

  it("ferme la session et l'explique quand le renouvellement est refusé", async () => {
    await connecter();
    clientRequetes.setQueryData(['compte'], { prenom: 'Roland' });
    simulerApi({
      'GET /v1/compte': erreur(401, 'NON_AUTHENTIFIE'),
      'POST /v1/auth/rafraichissement': erreur(401, 'SESSION_EXPIREE'),
    });
    await expect(compte()).rejects.toMatchObject({ code: 'NON_AUTHENTIFIE' });
    expect(useSession.getState()).toMatchObject({ etat: 'absente', fin: 'expiree' });
    expect(clientRequetes.getQueryData(['compte'])).toBeUndefined();
    expect(await coffre.lire('session')).toBeNull();
  });

  it('garde la session quand le renouvellement échoue pour une panne', async () => {
    await connecter();
    simulerApi({
      'GET /v1/compte': erreur(401, 'NON_AUTHENTIFIE'),
      'POST /v1/auth/rafraichissement': erreur(503, 'MAINTENANCE'),
    });
    await expect(compte()).rejects.toMatchObject({ code: 'MAINTENANCE' });
    expect(useSession.getState().etat).toBe('ouverte');
  });

  it("n'applique pas un renouvellement terminé après la déconnexion", async () => {
    await connecter();
    let repondre: () => void = () => undefined;
    simulerApi({
      'GET /v1/compte': erreur(401, 'NON_AUTHENTIFIE'),
      'POST /v1/auth/rafraichissement': () =>
        new Promise((suite) => {
          repondre = () => suite([200, { jetons: jetons(2) }]);
        }),
    });
    const requete = compte().catch(() => undefined);
    await vider();
    await seDeconnecter();
    repondre();
    await requete;
    expect(lireJetonAcces()).toBeNull();
    expect(await coffre.lire('session')).toBeNull();
  });
});

describe('déconnexion', () => {
  it("efface tout sur l'appareil et prévient l'API", async () => {
    await connecter();
    await reglerBiometrie(true);
    const appels = simulerApi();
    await seDeconnecter();
    await vider();
    expect(appels).toEqual([
      expect.objectContaining({
        route: 'POST /v1/auth/deconnexion',
        corps: { jetonRafraichissement: 'rafraichissement-1' },
      }),
    ]);
    for (const cle of ['session', 'biometrie', 'activite'] as const) expect(await coffre.lire(cle)).toBeNull();
    // L'appareil reste reconnu : pas de code par email à la prochaine connexion.
    expect(await coffre.lire('appareil')).toBe('appareil-1');
  });
});

describe('inactivité', () => {
  it("ferme la session après le délai, mais pas avant, ni après un geste", async () => {
    await connecter();
    jest.advanceTimersByTime(14 * MINUTE);
    signalerActivite();
    jest.advanceTimersByTime(14 * MINUTE);
    expect(useSession.getState().etat).toBe('ouverte');
    jest.advanceTimersByTime(2 * MINUTE);
    expect(useSession.getState()).toMatchObject({ etat: 'absente', fin: 'inactivite' });
  });

  it('verrouille au lieu de fermer quand la biométrie est active', async () => {
    await connecter();
    await reglerBiometrie(true);
    jest.advanceTimersByTime(16 * MINUTE);
    expect(useSession.getState()).toMatchObject({ etat: 'ouverte', verrouillee: true });
    deverrouiller();
    controlerInactivite();
    expect(useSession.getState()).toMatchObject({ etat: 'ouverte', verrouillee: false });
  });

  it("ferme la session si l'heure du téléphone a été reculée", async () => {
    await connecter();
    jest.setSystemTime(Date.now() - 60 * MINUTE);
    controlerInactivite();
    expect(useSession.getState()).toMatchObject({ etat: 'absente', fin: 'inactivite' });
  });
});

describe('lancement', () => {
  it('reprend une session récente', async () => {
    await connecter();
    jest.setSystemTime(Date.now() + 5 * MINUTE);
    await demarrerSession(true);
    expect(useSession.getState()).toMatchObject({ etat: 'ouverte', verrouillee: false });
  });

  it('ferme une session restée trop longtemps sans activité', async () => {
    await connecter();
    jest.setSystemTime(Date.now() + 16 * MINUTE);
    await demarrerSession(true);
    expect(useSession.getState()).toMatchObject({ etat: 'absente', fin: 'inactivite' });
  });

  it('demande toujours la biométrie quand elle est active', async () => {
    await connecter();
    await reglerBiometrie(true);
    await demarrerSession(true);
    expect(useSession.getState()).toMatchObject({ etat: 'ouverte', verrouillee: true, biometrie: true });
  });

  it("n'ouvre pas une session gardée par iOS après une réinstallation", async () => {
    await connecter();
    await demarrerSession(false);
    expect(useSession.getState().etat).toBe('absente');
    expect(await coffre.lire('session')).toBeNull();
  });

  it('demande de se reconnecter quand le stockage sécurisé est illisible', async () => {
    await connecter();
    jest.mocked(SecureStore.getItemAsync).mockRejectedValueOnce(new Error('illisible'));
    await demarrerSession(true);
    expect(useSession.getState().etat).toBe('absente');
  });
});
