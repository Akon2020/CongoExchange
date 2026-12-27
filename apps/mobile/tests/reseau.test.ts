import { MutationObserver, onlineManager } from '@tanstack/react-query';
import { api, nommerAppareil } from '@/services/api/client';
import { clientRequetes } from '@/services/reseau';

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

it("identifie la version, la plateforme et l'appareil auprès de l'API, sans cookie", async () => {
  const appel = jest
    .spyOn(globalThis, 'fetch')
    .mockResolvedValue(new Response('{}', { headers: { 'Content-Type': 'application/json' } }));

  await api.GET('/health/live');

  const [adresse, options] = appel.mock.calls[0] ?? [];
  expect(adresse).toBe('http://api.test/health/live');
  expect(options).toMatchObject({
    method: 'GET',
    credentials: 'omit',
    headers: { 'X-Platform': 'ios', 'X-App-Version': '1.0.0', 'X-Device-Name': 'iPhone' },
  });
});

it("nomme l'appareil par sa marque et son modèle, en caractères simples", () => {
  expect(nommerAppareil('Samsung', 'SM-A546B')).toBe('Samsung SM-A546B');
  expect(nommerAppareil('TECNO', 'TECNO Spark 20')).toBe('TECNO Spark 20');
  expect(nommerAppareil('Itel', 'Modèle é')).toBe('Itel Modle');
  expect(nommerAppareil(null, null)).toBe('iPhone');
});
