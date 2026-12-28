import { creerFournisseurCours } from './fournisseurCours';

const REPONSE = {
  id: 'bitcoin',
  current_price: 48216.94937485431,
  price_change_percentage_24h: -2.04224,
  total_volume: 20134892190,
  market_cap: 970453492184,
  high_24h: 50285,
  low_24h: null,
  market_cap_rank: 1,
  last_updated: '2026-12-28T05:36:56.000Z',
};
const appel = jest.fn<ReturnType<typeof fetch>, Parameters<typeof fetch>>();
const repondre = (statut: number, corps: unknown) =>
  appel.mockResolvedValueOnce(new Response(JSON.stringify(corps), { status: statut }));
const lire = () => {
  const fournisseur = creerFournisseurCours({ COURS_FOURNISSEUR: 'coingecko', COURS_CLE_API: 'cle-essai' });
  if (!fournisseur) throw new Error('Fournisseur absent');
  return fournisseur.lire(['bitcoin']);
};

const origine = globalThis.fetch;
beforeAll(() => {
  globalThis.fetch = appel;
});
afterAll(() => {
  globalThis.fetch = origine;
});

it("n'existe pas sans réglage", () => {
  expect(creerFournisseurCours({})).toBeUndefined();
});

it("lit les cours en chaînes décimales et garde la clé hors de l'adresse", async () => {
  repondre(200, [REPONSE]);
  expect(await lire()).toEqual([
    {
      identifiant: 'bitcoin',
      prixUsd: '48216.94937485431',
      variation24h: '-2.04224',
      volume24hUsd: '20134892190',
      capitalisationUsd: '970453492184',
      plusHaut24hUsd: '50285',
      plusBas24hUsd: null,
      rangCapitalisation: 1,
      dateCours: new Date('2026-12-28T05:36:56.000Z'),
    },
  ]);
  const [adresse, options] = appel.mock.calls[0] ?? [];
  expect(adresse).toContain('ids=bitcoin');
  expect(adresse).not.toContain('cle-essai');
  expect(options?.headers).toMatchObject({ 'x-cg-demo-api-key': 'cle-essai' });
});

it('refuse une réponse en erreur, un prix nul ou un format inattendu', async () => {
  repondre(429, {});
  await expect(lire()).rejects.toThrow('429');
  repondre(200, [{ ...REPONSE, current_price: 0 }]);
  await expect(lire()).rejects.toThrow();
  repondre(200, { erreur: 'format' });
  await expect(lire()).rejects.toThrow();
});
