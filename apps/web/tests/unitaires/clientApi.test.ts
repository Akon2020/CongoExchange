import { afterEach, describe, expect, it, vi } from 'vitest';
import { clientApi } from '@/lib/api/client';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('clientApi', () => {
  it('refuse de démarrer sans API_URL', () => {
    vi.stubEnv('API_URL', '');
    expect(() => clientApi()).toThrow('API_URL');
  });

  it("appelle l'adresse configurée", async () => {
    vi.stubEnv('API_URL', 'http://api.test');
    const requete = vi.fn<(demande: Request) => Promise<Response>>();
    requete.mockResolvedValue(Response.json({ statut: 'ok' }));
    vi.stubGlobal('fetch', requete);
    const { response } = await clientApi().GET('/health/live');
    expect(response.status).toBe(200);
    expect(requete.mock.calls[0]?.[0].url).toBe('http://api.test/health/live');
  });
});
