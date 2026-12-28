import { Router } from 'express';
import request from 'supertest';
import { creerApp } from '../../src/app';
import { creerEnvFictif } from '../../src/config/envFictif';
import { creerContexte } from '../../src/contexte';
import { comparerRoutes } from '../../src/documentation/comparerRoutes';
import { genererDocument } from '../../src/documentation/openapi';
import { creerJournal } from '../../src/lib/journal';
import { creerModules } from '../../src/modules';

const env = creerEnvFictif();
const contexte = creerContexte(env, creerJournal(env));

describe('comparerRoutes', () => {
  it("ne trouve aucun écart dans l'API", () => {
    const modules = creerModules(contexte);
    expect(comparerRoutes(modules, genererDocument())).toEqual({ nonDocumentees: [], sansRoute: [] });
  });

  it('signale une route non documentée et une documentation sans route', () => {
    const routeur = Router();
    routeur.post('/:reference/route-fictive', (_req, res) => void res.end());
    const ecarts = comparerRoutes([{ prefixe: '/v1/operations', routeur }], genererDocument());
    expect(ecarts.nonDocumentees).toEqual(['POST /v1/operations/{reference}/route-fictive']);
    expect(ecarts.sansRoute).toContain('GET /health/live');
  });

  it('refuse un routeur imbriqué, qui échapperait au contrôle', () => {
    const routeur = Router().use('/interne', Router());
    expect(() => comparerRoutes([{ prefixe: '/v1/x', routeur }], genererDocument())).toThrow(/routes directes/);
  });
});

describe('accès aux routes', () => {
  const METHODES = ['get', 'post', 'put', 'patch', 'delete'] as const;
  const protegees = Object.entries(genererDocument().paths ?? {}).flatMap(([chemin, operations]) =>
    METHODES.filter((methode) => operations[methode]?.security).map((methode) => ({ methode, chemin })),
  );
  // Toute route absente de cette liste doit exiger une session.
  const PUBLIQUES = /^\/(health\/|v1\/config\/public$|v1\/(pays|devises|cryptos|niveaux-verification)$|v1\/marches(\/|$)|v1\/auth\/|v1\/equipe\/auth\/)/;

  it('documente une session pour chaque route privée', () => {
    const chemins = Object.keys(genererDocument().paths ?? {}).filter((chemin) => !PUBLIQUES.test(chemin));
    expect(new Set(protegees.map(({ chemin }) => chemin))).toEqual(new Set(chemins));
  });

  it('refuse sans session chaque route privée', async () => {
    const app = creerApp(contexte);
    for (const { methode, chemin } of protegees) {
      const reponse = await request(app)[methode](chemin.replace(/\{\w+\}/g, '1'));
      expect({ methode, chemin, statut: reponse.status }).toEqual({ methode, chemin, statut: 401 });
    }
  });
});
