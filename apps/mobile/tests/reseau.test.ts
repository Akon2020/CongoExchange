import { MutationObserver, onlineManager } from '@tanstack/react-query';
import { creerClientApi } from '@/services/api/client';
import { clientRequetes } from '@/services/reseau';

// Jest n'évalue pas app.config.ts : la version est fournie ici.
jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { expoConfig: { version: '1.0.0' } },
}));

afterEach(() => {
  onlineManager.setOnline(true);
  clientRequetes.clear();
  jest.restoreAllMocks();
});

it("n'envoie qu'une fois une opération, sans la garder en attente hors connexion", async () => {
  onlineManager.setOnline(false);
  const envoyer = jest.fn(() => Promise.reject(new Error('Réseau indisponible')));
  const operation = new MutationObserver(clientRequetes, { mutationFn: envoyer });

  await expect(operation.mutate()).rejects.toThrow('Réseau indisponible');
  onlineManager.setOnline(true);
  await clientRequetes.resumePausedMutations();

  expect(envoyer).toHaveBeenCalledTimes(1);
});

it("identifie la version et la plateforme auprès de l'API, sans cookie", async () => {
  process.env.EXPO_PUBLIC_API_URL = 'http://api.test';
  const appel = jest
    .spyOn(globalThis, 'fetch')
    .mockResolvedValue(new Response('{}', { headers: { 'Content-Type': 'application/json' } }));

  await creerClientApi().GET('/health/live');

  const requete = appel.mock.calls[0]?.[0] as Request;
  expect(requete.url).toBe('http://api.test/health/live');
  expect(requete.headers.get('X-Platform')).toBe('ios');
  expect(requete.headers.get('X-App-Version')).toBe('1.0.0');
  expect(requete.credentials).toBe('omit');
});
