import request from 'supertest';
import {
  CodeVerification,
  Consentement,
  EnvoiMessage,
  EvenementSecurite,
  Parrainage,
  Session,
  TentativeConnexion,
  Utilisateur,
} from '../../src/db/models';
import {
  schemaConnexion,
  schemaDemandeReinitialisation,
  schemaEtapeAttendue,
  schemaJetonReinitialisation,
  schemaRafraichissement,
} from '../../src/modules/auth/auth.schema';
import {
  schemaCodesSecours,
  schemaCompte,
  schemaPreparationTotp,
  schemaSecuriteClient,
  schemaSessions,
} from '../../src/modules/compte/compte.schema';
import { schemaConfigurationPublique, schemaPays } from '../../src/modules/configuration/configuration.schema';
import {
  codeErreur,
  codeTotp,
  conforme,
  lireCode,
  lireCorps,
  lireJetonLien,
  navigateur,
  preparerApi,
  type Api,
} from './outils/base';

const MOT_DE_PASSE = 'Kivu2026';
const MINUTE = 60_000;

let api: Api;
beforeAll(async () => {
  api = await preparerApi('client');
}, 120_000);
afterAll(() => api.fermer());

let numero = 0;
const nouvelEmail = () => `client${(numero += 1)}@exemple.test`;

const inscription = (email: string, reste: object = {}) => ({
  prenom: 'Roland',
  nom: 'Rugenge',
  email,
  motDePasse: MOT_DE_PASSE,
  pays: 'cd',
  telephone: '0812 345 678',
  accepteConditions: true,
  ...reste,
});

const utilisateur = (email: string) => Utilisateur.findOne({ where: { email }, rejectOnEmpty: true });
const identifiant = async (email: string) => ({ idUtilisateur: (await utilisateur(email)).idUtilisateur });

/** Recule les dates d'envoi, comme si le délai de renvoi était passé. */
const passerDelaiRenvoi = async (email: string) =>
  api.contexte.sequelize.query(
    'UPDATE codesVerification SET dateCreation = dateCreation - INTERVAL 2 MINUTE WHERE idUtilisateur = ?',
    { replacements: [(await identifiant(email)).idUtilisateur] },
  );

async function inscrire(email = nouvelEmail(), reste: object = {}) {
  const site = navigateur(api.app);
  const body = await lireCorps(site('post', '/v1/auth/inscription', inscription(email, reste)).expect(201));
  const { jetonEtape } = conforme(schemaEtapeAttendue, body);
  const code = lireCode(await api.dernierEmail(email));
  const reponse = await site('post', '/v1/auth/inscription/verification', { jetonEtape, code }).expect(200);
  return { email, site, reponse };
}

const cookies = (reponse: request.Response) => (reponse.headers['set-cookie'] ?? []) as unknown as string[];

describe('données publiques', () => {
  it('liste les pays et les paramètres publics seulement', async () => {
    const pays = await request(api.app).get('/v1/pays').expect(200);
    expect(conforme(schemaPays, pays.body).donnees).toHaveLength(17);
    const configuration = await request(api.app).get('/v1/config/public').expect(200);
    const { parametres } = conforme(schemaConfigurationPublique, configuration.body);
    expect(parametres['codes.delaiRenvoiSecondes']).toBe(60);
    expect(parametres).not.toHaveProperty('connexion.essaisMaximum');
  });
});

describe('inscription', () => {
  it("crée le compte, vérifie l'email et ouvre la session sans montrer les jetons au navigateur", async () => {
    const { email, site, reponse } = await inscrire();
    const session = conforme(schemaConnexion, reponse.body);
    expect(Object.keys(session).sort()).toEqual(['dateExpirationAcces', 'etape']);
    const poses = cookies(reponse);
    expect(poses.map((cookie) => cookie.split('=')[0]).sort()).toEqual([
      'ce_acces',
      'ce_appareil',
      'ce_rafraichissement',
    ]);
    for (const cookie of poses) expect(cookie).toMatch(/HttpOnly.*SameSite=Lax/);

    const compte = conforme(schemaCompte, (await site('get', '/v1/compte').expect(200)).body);
    expect(compte).toMatchObject({ email, telephone: '+243812345678', niveauVerification: 0 });
    expect(await Consentement.count({ where: await identifiant(email) })).toBe(2);
    const envoi = await EnvoiMessage.findOne({ where: await identifiant(email), rejectOnEmpty: true });
    expect(envoi).toMatchObject({ statut: 'envoye', destinationMasquee: 'c•••••@exemple.test' });
  });

  it('refuse un formulaire incomplet en citant chaque champ', async () => {
    const corps = inscription('pas-un-email', { accepteConditions: false, prenom: 'https://x.test' });
    const body = await lireCorps(request(api.app).post('/v1/auth/inscription').send(corps).expect(422));
    expect(Object.keys((body as { erreur: { details: { champs: object } } }).erreur.details.champs).sort()).toEqual(
      ['accepteConditions', 'email', 'prenom'],
    );
  });

  it.each([
    ['telephone', { telephone: '81 234 567' }],
    ['telephone', { telephone: '+33612345678' }],
    ['pays', { pays: 'fr' }],
    ['codeParrainage', { codeParrainage: 'CE-ABSENT' }],
    ['motDePasse', { motDePasse: 'kivu' }],
  ])('refuse un champ %s incorrect (%j)', async (champ, reste) => {
    const corps = inscription(nouvelEmail(), reste);
    const body = await lireCorps(request(api.app).post('/v1/auth/inscription').send(corps).expect(422));
    expect((body as { erreur: { details: { champs: object } } }).erreur.details.champs).toHaveProperty(champ);
  });

  it('refuse un email déjà vérifié, même en majuscules', async () => {
    const { email } = await inscrire();
    const reponse = await request(api.app)
      .post('/v1/auth/inscription')
      .send(inscription(email.toUpperCase()))
      .expect(409);
    expect(codeErreur(reponse)).toBe('EMAIL_DEJA_UTILISE');
  });

  it("reprend une inscription non vérifiée et rend l'ancienne étape inutilisable", async () => {
    const email = nouvelEmail();
    const site = navigateur(api.app);
    const premiere = await site('post', '/v1/auth/inscription', inscription(email)).expect(201);
    const { jetonEtape: ancien } = conforme(schemaEtapeAttendue, premiere.body);

    const immediate = await site('post', '/v1/auth/inscription', inscription(email));
    expect(codeErreur(immediate)).toBe('CODE_DEJA_ENVOYE');

    await passerDelaiRenvoi(email);
    await site('post', '/v1/auth/inscription', inscription(email, { nom: 'Autre' })).expect(201);
    const code = lireCode(await api.dernierEmail(email));
    const refus = await site('post', '/v1/auth/inscription/verification', { jetonEtape: ancien, code });
    expect(codeErreur(refus)).toBe('CODE_EXPIRE');
    expect(await Utilisateur.count({ where: { email } })).toBe(1);
  });

  it("corrige l'email avant sa vérification", async () => {
    const [faux, juste] = [nouvelEmail(), nouvelEmail()];
    const site = navigateur(api.app);
    const debut = await site('post', '/v1/auth/inscription', inscription(faux)).expect(201);
    const suite = await site('patch', '/v1/auth/inscription/email', {
      jetonEtape: conforme(schemaEtapeAttendue, debut.body).jetonEtape,
      email: juste,
    }).expect(200);
    await site('post', '/v1/auth/inscription/verification', {
      jetonEtape: conforme(schemaEtapeAttendue, suite.body).jetonEtape,
      code: lireCode(await api.dernierEmail(juste)),
    }).expect(200);
  });

  it('enregistre le parrain et le gain du moment', async () => {
    const { email: emailParrain } = await inscrire();
    const { codeParrainage, idUtilisateur: idParrain } = await utilisateur(emailParrain);
    expect(codeParrainage).toMatch(/^CE-[2-9A-Z]{6}$/);
    const { email } = await inscrire(nouvelEmail(), { codeParrainage: codeParrainage.toLowerCase() });
    const lien = await Parrainage.findOne({ where: { idParrain }, rejectOnEmpty: true });
    expect(lien.idFilleul).toBe((await utilisateur(email)).idUtilisateur);
    expect(lien).toMatchObject({ montantGain: '0.05', statut: 'enAttente' });
  });

  it("annule un code après trop d'essais", async () => {
    const email = nouvelEmail();
    const site = navigateur(api.app);
    const body = await lireCorps(site('post', '/v1/auth/inscription', inscription(email)).expect(201));
    const { jetonEtape } = conforme(schemaEtapeAttendue, body);
    const code = lireCode(await api.dernierEmail(email));
    const faux = code === '000000' ? '000001' : '000000';
    const essayer = (saisie: string) =>
      site('post', '/v1/auth/inscription/verification', { jetonEtape, code: saisie });
    for (let essai = 0; essai < 5; essai += 1) expect(codeErreur(await essayer(faux))).toBe('CODE_INVALIDE');
    expect(codeErreur(await essayer(code))).toBe('CODE_EXPIRE');
  });

  it('refuse un code expiré, puis en envoie un nouveau', async () => {
    const email = nouvelEmail();
    const site = navigateur(api.app);
    const body = await lireCorps(site('post', '/v1/auth/inscription', inscription(email)).expect(201));
    const { jetonEtape } = conforme(schemaEtapeAttendue, body);
    expect(codeErreur(await site('post', '/v1/auth/renvoi-code', { jetonEtape }))).toBe('CODE_DEJA_ENVOYE');

    await CodeVerification.update({ dateExpiration: new Date(0) }, { where: await identifiant(email) });
    const code = lireCode(await api.dernierEmail(email));
    const refus = await site('post', '/v1/auth/inscription/verification', { jetonEtape, code });
    expect(codeErreur(refus)).toBe('CODE_EXPIRE');

    await passerDelaiRenvoi(email);
    const renvoi = await site('post', '/v1/auth/renvoi-code', { jetonEtape }).expect(200);
    await site('post', '/v1/auth/inscription/verification', {
      jetonEtape: conforme(schemaEtapeAttendue, renvoi.body).jetonEtape,
      code: lireCode(await api.dernierEmail(email)),
    }).expect(200);
  });
});

describe('connexion', () => {
  const identifiants = (email: string, motDePasse = MOT_DE_PASSE) => ({ email, motDePasse });

  it("reconnaît l'appareil, et demande un code sur un autre", async () => {
    const { email, site } = await inscrire();
    const connu = await site('post', '/v1/auth/connexion', identifiants(email)).expect(200);
    expect(conforme(schemaConnexion, connu.body).etape).toBe('terminee');

    const autre = navigateur(api.app);
    const body = await lireCorps(autre('post', '/v1/auth/connexion', identifiants(email)).expect(200));
    const etape = conforme(schemaConnexion, body);
    if (etape.etape !== 'codeConnexion') throw new Error(`Étape inattendue : ${etape.etape}`);
    await autre('get', '/v1/compte').expect(401);
    // Recommencer aussitôt ne renvoie pas d'email : le premier code reste valable.
    const nombre = api.emails.length;
    await autre('post', '/v1/auth/connexion', identifiants(email)).expect(200);
    expect(api.emails).toHaveLength(nombre);

    const code = lireCode(await api.dernierEmail(email));
    const { jetonEtape } = etape;
    await autre('post', '/v1/auth/connexion/validation', { jetonEtape, code }).expect(200);
    await autre('get', '/v1/compte').expect(200);
    expect(
      await EvenementSecurite.count({ where: { ...(await identifiant(email)), type: 'nouvelAppareil' } }),
    ).toBe(1);
    const alerte = await api.dernierEmail(email);
    expect(alerte.objet).toBe('Nouvelle connexion à votre compte');
    expect(alerte.texte).toContain('Chrome · Windows');
    const rejeu = await autre('post', '/v1/auth/connexion/validation', { jetonEtape, code });
    expect(codeErreur(rejeu)).toBe('CODE_EXPIRE');
  });

  it('bloque après les essais configurés, même avec le bon mot de passe, puis débloque', async () => {
    const { email, site } = await inscrire();
    const restants = [];
    for (let essai = 0; essai < 2; essai += 1) {
      const body = await lireCorps(site('post', '/v1/auth/connexion', identifiants(email, 'Faux2026')).expect(401));
      restants.push((body as { erreur: { details: { essaisRestants: number } } }).erreur.details.essaisRestants);
    }
    expect(restants).toEqual([2, 1]);
    for (const motDePasse of ['Faux2026', MOT_DE_PASSE]) {
      const reponse = await site('post', '/v1/auth/connexion', identifiants(email, motDePasse)).expect(429);
      expect(codeErreur(reponse)).toBe('COMPTE_BLOQUE');
    }
    await api.contexte.sequelize.query(
      'UPDATE tentativesConnexion SET dateCreation = dateCreation - INTERVAL 16 MINUTE WHERE idUtilisateur = ?',
      { replacements: [(await identifiant(email)).idUtilisateur] },
    );
    await site('post', '/v1/auth/connexion', identifiants(email)).expect(200);
  });

  it("ne laisse pas dépasser le nombre d'essais avec des requêtes simultanées", async () => {
    const { email } = await inscrire();
    const reponses = await Promise.all(
      Array.from({ length: 8 }, () =>
        request(api.app).post('/v1/auth/connexion').send(identifiants(email, 'Faux2026')),
      ),
    );
    expect(reponses.filter(({ status }) => status === 401)).toHaveLength(2);
    const echecs = { ...(await identifiant(email)), motifEchec: 'motDePasse' as const };
    expect(await TentativeConnexion.count({ where: echecs })).toBe(3);
  });

  it('répond de la même façon pour un email inconnu', async () => {
    const inconnu = 'inconnu@absent.test';
    const { email } = await inscrire();
    const suite = async (adresse: string) => {
      const reponses = [];
      for (let essai = 0; essai < 4; essai += 1) {
        const reponse = await request(api.app)
          .post('/v1/auth/connexion')
          .send(identifiants(adresse, 'Faux2026'));
        const { code, message } = (reponse.body as { erreur: { code: string; message: string } }).erreur;
        reponses.push([reponse.status, code, message]);
      }
      return reponses;
    };
    expect(await suite(inconnu)).toEqual(await suite(email));
  });

  it('refuse un compte suspendu, sans le dire avant le bon mot de passe', async () => {
    const { email, site } = await inscrire();
    await Utilisateur.update({ statut: 'suspendu' }, { where: { email } });
    const faux = await site('post', '/v1/auth/connexion', identifiants(email, 'Faux2026'));
    expect(codeErreur(faux)).toBe('IDENTIFIANTS_INVALIDES');
    const juste = await site('post', '/v1/auth/connexion', identifiants(email));
    expect(codeErreur(juste)).toBe('COMPTE_SUSPENDU');
    expect(codeErreur(await site('post', '/v1/auth/rafraichissement'))).toBe('SESSION_EXPIREE');
  });
});

describe('session', () => {
  it('renouvelle les jetons et supporte deux appels simultanés', async () => {
    const { site } = await inscrire();
    const reponses = await Promise.all([1, 2, 3].map(() => site('post', '/v1/auth/rafraichissement')));
    for (const { status, body } of reponses) {
      expect(status).toBe(200);
      expect(conforme(schemaRafraichissement, body)).not.toHaveProperty('jetons');
    }
    const jetons = reponses.map((r) => cookies(r).find((c) => c.startsWith('ce_rafraichissement=')));
    expect(new Set(jetons).size).toBe(1);
    await site('get', '/v1/compte').expect(200);
  });

  it('révoque la session si un ancien jeton est réutilisé plus tard', async () => {
    const { email, site, reponse } = await inscrire();
    const vole = cookies(reponse).find((cookie) => cookie.startsWith('ce_rafraichissement='))?.split(';')[0];
    await site('post', '/v1/auth/rafraichissement').expect(200);
    await Session.update({ dateRotation: new Date(Date.now() - MINUTE) }, { where: await identifiant(email) });
    await request(api.app)
      .post('/v1/auth/rafraichissement')
      .set({ Cookie: vole ?? '', 'X-Platform': 'web' })
      .expect(401);
    await site('get', '/v1/compte').expect(401);
    expect(await EvenementSecurite.count({ where: { ...(await identifiant(email)), type: 'autre' } })).toBe(1);
  });

  it("ne donne jamais les jetons d'un cookie dans le corps, même à une fausse application mobile", async () => {
    const { reponse } = await inscrire();
    const cookie = cookies(reponse).map((ligne) => ligne.split(';')[0]).join('; ');
    const body = await lireCorps(request(api.app)
      .post('/v1/auth/rafraichissement')
      .set({ Cookie: cookie, 'X-Platform': 'android' })
      .expect(200));
    expect(body).not.toHaveProperty('jetons');
  });

  it("expire après l'inactivité configurée", async () => {
    const { email, site } = await inscrire();
    const ily = (minutes: number) => new Date(Date.now() - minutes * MINUTE);
    await Session.update({ dateDerniereActivite: ily(14) }, { where: await identifiant(email) });
    await site('get', '/v1/compte').expect(200);
    await Session.update({ dateDerniereActivite: ily(16) }, { where: await identifiant(email) });
    expect(codeErreur(await site('get', '/v1/compte'))).toBe('SESSION_EXPIREE');
    await site('post', '/v1/auth/rafraichissement').expect(401);
  });

  it('se ferme à la déconnexion', async () => {
    const { site, reponse } = await inscrire();
    const cookie = cookies(reponse).map((ligne) => ligne.split(';')[0]).join('; ');
    await site('post', '/v1/auth/deconnexion').expect(204);
    await site('get', '/v1/compte').expect(401);
    // Même une copie du cookie d'accès, encore dans sa durée de validité, est refusée.
    await request(api.app).get('/v1/compte').set('Cookie', cookie).expect(401);
  });

  it("refuse un jeton d'accès modifié ou destiné à l'équipe", async () => {
    const { site, reponse } = await inscrire();
    const jeton = /ce_acces=([^;]+)/.exec(cookies(reponse).join('\n'))?.[1] ?? '';
    await site('get', '/v1/compte').set('Authorization', `Bearer ${jeton}`).expect(200);
    const faux = await site('get', '/v1/compte').set('Authorization', `Bearer ${jeton.slice(0, -2)}xx`);
    expect(codeErreur(faux)).toBe('JETON_EXPIRE');
    await site('get', '/v1/equipe/membres').set('Authorization', `Bearer ${jeton}`).expect(401);
  });
});

describe('application mobile', () => {
  const mobile = (chemin: string, corps: object, entetes: Record<string, string> = {}) =>
    request(api.app)
      .post(chemin)
      .set({ 'X-Platform': 'android', 'X-App-Version': '1.0.0', 'X-Device-Name': 'Samsung Galaxy A54', ...entetes })
      .send(corps);

  it("reçoit ses jetons dans le corps et garde son identifiant d'appareil", async () => {
    const email = nouvelEmail();
    const debut = await mobile('/v1/auth/inscription', inscription(email)).expect(201);
    const { jetonEtape } = conforme(schemaEtapeAttendue, debut.body);
    const code = lireCode(await api.dernierEmail(email));
    const fin = await mobile('/v1/auth/inscription/verification', { jetonEtape, code }).expect(200);
    expect(cookies(fin)).toHaveLength(0);
    const session = conforme(schemaConnexion, fin.body);
    if (session.etape !== 'terminee' || !session.jetons || !session.identifiantAppareil) {
      throw new Error('Jetons attendus');
    }

    const { jetonRafraichissement } = session.jetons;
    const suite = await mobile('/v1/auth/rafraichissement', { jetonRafraichissement }).expect(200);
    const jetonAcces = conforme(schemaRafraichissement, suite.body).jetons?.jetonAcces ?? '';
    // Pas d'expiration par inactivité côté serveur : l'application se verrouille elle-même.
    await Session.update({ dateDerniereActivite: new Date(0) }, { where: await identifiant(email) });
    const sessions = await request(api.app)
      .get('/v1/compte/sessions')
      .set('Authorization', `Bearer ${jetonAcces}`)
      .expect(200);
    expect(conforme(schemaSessions, sessions.body).donnees).toMatchObject([
      { nomAppareil: 'Samsung Galaxy A54', plateforme: 'android', estCourante: true },
    ]);

    const entetes = { 'X-Device-Id': session.identifiantAppareil };
    const retour = await mobile('/v1/auth/connexion', { email, motDePasse: MOT_DE_PASSE }, entetes);
    expect(conforme(schemaConnexion, retour.body).etape).toBe('terminee');
  });

  it('réinitialise le mot de passe avec un code', async () => {
    const { email, site } = await inscrire();
    const demande = await mobile('/v1/auth/mot-de-passe-oublie', { email }).expect(202);
    expect(conforme(schemaDemandeReinitialisation, demande.body).minutesValidite).toBe(10);
    const code = lireCode(await api.dernierEmail(email));
    const body = await lireCorps(mobile('/v1/auth/mot-de-passe-oublie/verification', { email, code }).expect(200));
    const { jeton } = conforme(schemaJetonReinitialisation, body);
    await mobile('/v1/auth/reinitialisation', { jeton, motDePasse: 'Goma2027' }).expect(204);
    await site('get', '/v1/compte').expect(401);
    await site('post', '/v1/auth/connexion', { email, motDePasse: 'Goma2027' }).expect(200);
  });
});

describe('mot de passe oublié sur le web', () => {
  it('envoie un lien à usage unique, ferme les sessions et lève le blocage', async () => {
    const { email, site } = await inscrire();
    for (let essai = 0; essai < 3; essai += 1) {
      await site('post', '/v1/auth/connexion', { email, motDePasse: 'Faux2026' });
    }
    const demande = await site('post', '/v1/auth/mot-de-passe-oublie', { email }).expect(202);
    expect(conforme(schemaDemandeReinitialisation, demande.body).minutesValidite).toBe(30);
    const jeton = lireJetonLien(await api.dernierEmail(email));

    const faible = await site('post', '/v1/auth/reinitialisation', { jeton, motDePasse: 'goma' });
    expect(codeErreur(faible)).toBe('MOT_DE_PASSE_TROP_FAIBLE');
    await site('post', '/v1/auth/reinitialisation', { jeton, motDePasse: 'Goma2027' }).expect(204);
    const rejeu = await site('post', '/v1/auth/reinitialisation', { jeton, motDePasse: 'Goma2028' });
    expect(codeErreur(rejeu)).toBe('LIEN_EXPIRE');
    expect((await api.dernierEmail(email)).objet).toBe('Votre mot de passe a été modifié');
    await site('get', '/v1/compte').expect(401);
    await site('post', '/v1/auth/connexion', { email, motDePasse: 'Goma2027' }).expect(200);
  });

  it('répond pareil pour un email inconnu, sans rien envoyer', async () => {
    const nombre = api.emails.length;
    const reponse = await navigateur(api.app)('post', '/v1/auth/mot-de-passe-oublie', { email: 'x@absent.test' });
    expect(reponse.status).toBe(202);
    await api.contexte.taches.attendre();
    expect(api.emails).toHaveLength(nombre);
  });
});

describe('sécurité du compte', () => {
  it('change le mot de passe et ferme les autres sessions', async () => {
    const { email, site } = await inscrire();
    await Utilisateur.update({ exigeCodeNouvelAppareil: false }, { where: { email } });
    const autre = navigateur(api.app);
    await autre('post', '/v1/auth/connexion', { email, motDePasse: MOT_DE_PASSE }).expect(200);
    const changer = (motDePasseActuel: string) =>
      site('post', '/v1/compte/mot-de-passe', { motDePasseActuel, nouveauMotDePasse: 'Goma2027' });
    expect(codeErreur(await changer('Faux2026'))).toBe('MOT_DE_PASSE_INCORRECT');
    await changer(MOT_DE_PASSE).expect(204);
    await site('get', '/v1/compte').expect(200);
    await autre('get', '/v1/compte').expect(401);
  });

  it("active l'application d'authentification, l'exige à la connexion, puis la retire", async () => {
    const { email, site } = await inscrire();
    const refus = await site('post', '/v1/compte/totp/preparation', { motDePasse: 'Faux2026' });
    expect(codeErreur(refus)).toBe('MOT_DE_PASSE_INCORRECT');
    const preparation = await site('post', '/v1/compte/totp/preparation', { motDePasse: MOT_DE_PASSE });
    const { secret, jetonActivation } = conforme(schemaPreparationTotp, preparation.body);
    const code = codeTotp(secret);
    const corps = { jetonActivation, code };
    const activation = await site('post', '/v1/compte/totp/activation', corps).expect(200);
    const { codesSecours } = conforme(schemaCodesSecours, activation.body);
    expect(codesSecours).toHaveLength(8);
    const { totpSecretChiffre } = await utilisateur(email);
    expect(totpSecretChiffre?.toString('latin1')).not.toContain(secret);

    const connecter = async () => {
      const body = await lireCorps(site('post', '/v1/auth/connexion', { email, motDePasse: MOT_DE_PASSE }));
      const etape = conforme(schemaConnexion, body);
      if (etape.etape !== 'totp') throw new Error(`Étape inattendue : ${etape.etape}`);
      return etape.jetonEtape;
    };
    const valider = async (saisie: string) =>
      site('post', '/v1/auth/connexion/validation', { jetonEtape: await connecter(), code: saisie });
    expect(codeErreur(await valider(code))).toBe('CODE_INVALIDE');
    expect((await valider(codeTotp(secret, 1))).status).toBe(200);
    const [premier = '', second = ''] = codesSecours;
    expect((await valider(premier.toLowerCase().replace('-', ''))).status).toBe(200);
    expect(codeErreur(await valider(premier))).toBe('CODE_INVALIDE');

    const securite = await site('get', '/v1/compte/securite').expect(200);
    expect(conforme(schemaSecuriteClient, securite.body)).toMatchObject({
      codesSecoursRestants: 7,
      minutesInactivite: 15,
    });
    const retirer = (code?: string) =>
      site('post', '/v1/compte/totp/desactivation', { motDePasse: MOT_DE_PASSE, code });
    expect(codeErreur(await retirer())).toBe('CODE_REQUIS');
    await retirer(second).expect(204);
    expect((await utilisateur(email)).totpSecretChiffre).toBeNull();
  });

  it("n'accepte pas l'activation préparée par un autre compte", async () => {
    const [a, b] = [await inscrire(), await inscrire()];
    const body = await lireCorps(a.site('post', '/v1/compte/totp/preparation', { motDePasse: MOT_DE_PASSE }));
    const { secret, jetonActivation } = conforme(schemaPreparationTotp, body);
    const corps = { jetonActivation, code: codeTotp(secret) };
    expect(codeErreur(await b.site('post', '/v1/compte/totp/activation', corps))).toBe('ETAPE_EXPIREE');
  });

  it('ne ferme que ses propres sessions, et limite à un appareil sur demande', async () => {
    const [a, b] = [await inscrire(), await inscrire()];
    const { idSession } = await Session.findOne({ where: await identifiant(b.email), rejectOnEmpty: true });
    await a.site('delete', `/v1/compte/sessions/${idSession}`).expect(404);
    await b.site('get', '/v1/compte').expect(200);

    await a.site('patch', '/v1/compte/securite', {
      autoriseMultiAppareils: false,
      exigeCodeNouvelAppareil: false,
    }).expect(200);
    const autre = navigateur(api.app);
    await autre('post', '/v1/auth/connexion', { email: a.email, motDePasse: MOT_DE_PASSE }).expect(200);
    await a.site('get', '/v1/compte').expect(401);
    await autre('delete', '/v1/compte/sessions').expect(204);
    await autre('get', '/v1/compte').expect(200);
  });
});
