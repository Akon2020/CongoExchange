import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const reponse = (statut: number, corps?: unknown) =>
  new Response(corps === undefined ? null : JSON.stringify(corps), {
    status: statut,
    headers: { 'Content-Type': 'application/json' },
  });
const refus = (statut: number, code: string) =>
  reponse(statut, { erreur: { code, message: code, details: {}, idRequete: 'req_1' } });

const requeteFetch = vi.fn<(entree: Request | string, options?: RequestInit) => Promise<Response>>();
const adresses = () =>
  requeteFetch.mock.calls.map(([entree]) => new URL(entree instanceof Request ? entree.url : entree).pathname);

/** Les modules gardent l'état de la session : chaque test en prend de nouveaux. */
async function charger() {
  vi.resetModules();
  const [{ api, lire }, { finSession }, { useSurveillanceSession }] = await Promise.all([
    import('@/lib/api/navigateur'),
    import('@/lib/session'),
    import('@/hooks/useSurveillanceSession'),
  ]);
  return { lireCompte: () => lire(api.client.GET('/v1/compte')), finSession, useSurveillanceSession };
}

beforeEach(() => {
  vi.stubGlobal('fetch', requeteFetch);
  localStorage.clear();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  requeteFetch.mockReset();
});

describe('renouvellement de la session', () => {
  it('renouvelle une seule fois pour des lectures simultanées, puis les rejoue', async () => {
    const { lireCompte, finSession } = await charger();
    let valable = false;
    requeteFetch.mockImplementation((entree) => {
      if (!(entree instanceof Request)) {
        valable = true;
        return Promise.resolve(reponse(204));
      }
      return Promise.resolve(valable ? reponse(200, { prenom: 'Roland' }) : refus(401, 'NON_AUTHENTIFIE'));
    });
    const resultats = await Promise.all([lireCompte(), lireCompte(), lireCompte()]);
    expect(resultats.map(({ prenom }) => prenom)).toEqual(['Roland', 'Roland', 'Roland']);
    expect(adresses().filter((chemin) => chemin === '/v1/auth/rafraichissement')).toHaveLength(1);
    expect(finSession.lire('client')).toBeNull();
  });

  it('signale la fin de session quand le renouvellement est refusé', async () => {
    const { lireCompte, finSession } = await charger();
    requeteFetch.mockImplementation(() => Promise.resolve(refus(401, 'NON_AUTHENTIFIE')));
    await expect(lireCompte()).rejects.toMatchObject({ code: 'NON_AUTHENTIFIE', statut: 401 });
    expect(finSession.lire('client')).toBe('expiree');
    expect(finSession.lire('equipe')).toBeNull();
  });

  it("ne ferme pas la session quand l'API est indisponible", async () => {
    const { lireCompte, finSession } = await charger();
    requeteFetch.mockImplementation((entree) =>
      Promise.resolve(entree instanceof Request ? refus(401, 'NON_AUTHENTIFIE') : refus(503, 'MAINTENANCE')),
    );
    await expect(lireCompte()).rejects.toMatchObject({ code: 'MAINTENANCE', estPassagere: true });
    requeteFetch.mockRejectedValue(new TypeError('échec réseau'));
    await expect(lireCompte()).rejects.toMatchObject({ code: 'RESEAU', estPassagere: true });
    expect(finSession.lire('client')).toBeNull();
  });
});

describe("surveillance de l'inactivité", () => {
  const MINUTE = 60_000;

  it('ferme la session après le délai, sans jamais la prolonger seule', async () => {
    const { finSession, useSurveillanceSession } = await charger();
    vi.useFakeTimers();
    requeteFetch.mockImplementation(() => Promise.resolve(reponse(204)));
    renderHook(() => useSurveillanceSession('client', 15));
    await vi.advanceTimersByTimeAsync(14 * MINUTE);
    expect(requeteFetch).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(MINUTE + 10_000);
    expect(finSession.lire('client')).toBe('inactivite');
    expect(adresses()).toEqual(['/v1/auth/deconnexion']);
  });

  it('prolonge la session tant que la personne agit', async () => {
    const { finSession, useSurveillanceSession } = await charger();
    vi.useFakeTimers();
    requeteFetch.mockImplementation(() => Promise.resolve(reponse(204)));
    renderHook(() => useSurveillanceSession('client', 15));
    for (let minute = 0; minute < 20; minute += 1) {
      await vi.advanceTimersByTimeAsync(MINUTE);
      window.dispatchEvent(new Event('keydown'));
    }
    expect(finSession.lire('client')).toBeNull();
    expect(new Set(adresses())).toEqual(new Set(['/v1/auth/rafraichissement']));
    expect(requeteFetch.mock.calls.length).toBeLessThanOrEqual(5);
  });
});
