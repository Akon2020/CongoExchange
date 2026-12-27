import { Router } from 'express';
import { comparerRoutes } from '../../src/documentation/comparerRoutes';
import { genererDocument } from '../../src/documentation/openapi';
import { creerModules } from '../../src/modules';

describe('comparerRoutes', () => {
  it("ne trouve aucun écart dans l'API", () => {
    const modules = creerModules({ verifierBase: () => Promise.resolve() });
    expect(comparerRoutes(modules, genererDocument())).toEqual({ nonDocumentees: [], sansRoute: [] });
  });

  it('signale une route non documentée et une documentation sans route', () => {
    const routeur = Router();
    routeur.post('/:reference/annulation', (_req, res) => void res.end());
    const ecarts = comparerRoutes([{ prefixe: '/v1/operations', routeur }], genererDocument());
    expect(ecarts.nonDocumentees).toEqual(['POST /v1/operations/{reference}/annulation']);
    expect(ecarts.sansRoute).toContain('GET /health/live');
  });

  it('refuse un routeur imbriqué, qui échapperait au contrôle', () => {
    const routeur = Router().use('/interne', Router());
    expect(() => comparerRoutes([{ prefixe: '/v1/x', routeur }], genererDocument())).toThrow(/routes directes/);
  });
});
