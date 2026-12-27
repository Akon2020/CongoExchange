import request from 'supertest';
import { creerApp } from '../../src/app';
import { creerEnvFictif } from '../../src/config/envFictif';
import { creerContexte } from '../../src/contexte';
import { schemaErreur } from '../../src/documentation/schemas';
import { creerJournal } from '../../src/lib/journal';
import { schemaEnVie, schemaPret } from '../../src/modules/sante/sante.schema';

const ORIGINE = 'http://localhost:3000';

interface Options {
  environnement?: 'test' | 'production';
  limite?: number;
  verifierBase?: () => Promise<void>;
}

function app({ environnement = 'test', limite = 1000, verifierBase = () => Promise.resolve() }: Options = {}) {
  const env = creerEnvFictif({ NODE_ENV: environnement, LIMITE_REQUETES_PAR_MINUTE: limite });
  return creerApp(creerContexte(env, creerJournal(env), { verifierBase }));
}

describe('santé', () => {
  it('répond sur /health/live même si la base est arrêtée', async () => {
    const reponse = await request(app({ verifierBase: () => Promise.reject(new Error('arrêtée')) })).get(
      '/health/live',
    );
    expect(reponse.status).toBe(200);
    schemaEnVie.strict().parse(reponse.body);
  });

  it('répond sur /health/ready quand la base est disponible', async () => {
    const reponse = await request(app()).get('/health/ready');
    expect(reponse.status).toBe(200);
    schemaPret.strict().parse(reponse.body);
  });

  it('renvoie 503 sans détail interne quand la base est arrêtée', async () => {
    const verifierBase = () => Promise.reject(new Error('ECONNREFUSED 127.0.0.1'));
    const reponse = await request(app({ verifierBase })).get('/health/ready');
    expect(reponse.status).toBe(503);
    expect(schemaErreur.strict().parse(reponse.body).erreur.code).toBe('SERVICE_INDISPONIBLE');
    expect(reponse.text).not.toContain('ECONNREFUSED');
  });
});

describe('socle HTTP', () => {
  it("renvoie l'identifiant de requête reçu, dans l'en-tête et dans l'erreur", async () => {
    const reponse = await request(app()).get('/inconnue').set('X-Request-Id', 'req_client01');
    expect(reponse.status).toBe(404);
    expect(reponse.headers['x-request-id']).toBe('req_client01');
    expect(schemaErreur.parse(reponse.body).erreur).toMatchObject({
      code: 'RESSOURCE_INTROUVABLE',
      idRequete: 'req_client01',
    });
  });

  it.each(['<script>', 'a'.repeat(41)])('remplace l\'identifiant de requête invalide « %s »', async (id) => {
    const reponse = await request(app()).get('/health/live').set('X-Request-Id', id);
    expect(reponse.headers['x-request-id']).toMatch(/^req_[0-9a-f]{16}$/);
  });

  it("n'autorise par CORS que les origines déclarées", async () => {
    const autorisee = await request(app()).get('/health/live').set('Origin', ORIGINE);
    expect(autorisee.headers['access-control-allow-origin']).toBe(ORIGINE);
    const refusee = await request(app()).get('/health/live').set('Origin', 'https://autre.test');
    expect(refusee.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('pose les en-têtes de sécurité', async () => {
    const { headers } = await request(app()).get('/health/live');
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['x-powered-by']).toBeUndefined();
  });

  it('refuse un JSON illisible en 400', async () => {
    const reponse = await request(app())
      .post('/inconnue')
      .set('Content-Type', 'application/json')
      .send('{"montant":');
    expect(reponse.status).toBe(400);
    expect(schemaErreur.parse(reponse.body).erreur.code).toBe('REQUETE_INVALIDE');
  });

  it('refuse un corps trop volumineux en 413', async () => {
    const reponse = await request(app()).post('/inconnue').send({ texte: 'a'.repeat(200_000) });
    expect(reponse.status).toBe(413);
  });

  it('limite le nombre de requêtes', async () => {
    const instance = app({ limite: 1 });
    await request(instance).get('/health/live').expect(200);
    const reponse = await request(instance).get('/health/live');
    expect(reponse.status).toBe(429);
    expect(schemaErreur.parse(reponse.body).erreur.code).toBe('TROP_DE_REQUETES');
  });
});

describe('contrat', () => {
  it('publie la spécification et Swagger UI hors production', async () => {
    const contrat = await request(app()).get('/api/openapi.json');
    expect(contrat.body).toMatchObject({ openapi: '3.1.0', paths: { '/health/ready': {} } });
    await request(app()).get('/api/docs/').expect(200);
  });

  it("les réserve à l'équipe en production", async () => {
    await request(app({ environnement: 'production' })).get('/api/openapi.json').expect(401);
    await request(app({ environnement: 'production' })).get('/api/docs/').expect(401);
  });
});

describe('protection des requêtes par cookie', () => {
  const deconnecter = () => request(app()).post('/v1/auth/deconnexion').set('Cookie', 'ce_acces=essai');

  it("exige l'en-tête X-Platform", async () => {
    const reponse = await deconnecter();
    expect(reponse.status).toBe(403);
    expect(schemaErreur.parse(reponse.body).erreur.code).toBe('REQUETE_NON_AUTORISEE');
  });

  it("refuse l'origine d'un autre site", async () => {
    await deconnecter().set('X-Platform', 'web').set('Origin', 'https://autre.test').expect(403);
  });

  it('accepte une requête du site', async () => {
    await deconnecter().set('X-Platform', 'web').set('Origin', ORIGINE).expect(204);
  });
});
