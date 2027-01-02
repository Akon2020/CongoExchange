import { tirerReference } from './reference';

it('tire une référence de la longueur demandée', async () => {
  await expect(tirerReference('T', 4, () => Promise.resolve(false))).resolves.toMatch(/^T-[1-9]\d{3}$/);
});

it('recommence, puis allonge la référence quand les courtes sont prises', async () => {
  const essais: string[] = [];
  const reference = await tirerReference('CE', 5, (candidate) => {
    essais.push(candidate);
    return Promise.resolve(essais.length <= 4);
  });
  expect(essais).toHaveLength(5);
  expect(reference).toMatch(/^CE-[1-9]\d{5}$/);
});

it('échoue plutôt que de chercher sans fin', async () => {
  await expect(tirerReference('T', 4, () => Promise.resolve(true))).rejects.toThrow('Aucune référence libre');
});
