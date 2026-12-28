import { mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type request from 'supertest';
import {
  EvenementAudit,
  Fichier,
  Parametre,
  Session,
  Utilisateur,
  VerificationIdentite,
} from '../../src/db/models';
import { StockageDossier } from '../../src/lib/stockage';
import { schemaClient, schemaClients, schemaConnexions, schemaNotes } from '../../src/modules/clients/clients.schema';
import {
  schemaIdentite,
  schemaImageEnvoyee,
  schemaResumeVerifications,
  schemaVerification,
  schemaVerifications,
} from '../../src/modules/identite/identite.schema';
import { schemaOperations } from '../../src/modules/operations/operations.schema';
import { codeErreur, conforme, lireCorps, navigateur, preparerApi, type Api } from './outils/base';
import { creerClient, type Client } from './outils/client';
import { creerEquipe, type Membre } from './outils/equipe';

const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from('contenu tres reconnaissable')]);
const PNG = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.alloc(64, 7)]);
const COMPLETS = { documentValide: true, nomIdentique: true, visageIdentique: true, clientMajeur: true };

let api: Api;
let dossier: string;
let client: Client;
let conformite: Membre;
let agent: Membre;
let marketing: Membre;

beforeAll(async () => {
  dossier = await mkdtemp(join(tmpdir(), 'ce-identite-'));
  api = await preparerApi('identite', { stockage: new StockageDossier(dossier) });
  client = await creerClient(api, 'roland@exemple.test');
  const { inviter } = await creerEquipe(api);
  conformite = await inviter('esther@exemple.test', 'supportConformite', 'Esther Safari');
  agent = await inviter('didier@exemple.test', 'agentValidation');
  marketing = await inviter('awa@exemple.test', 'marketingContenu', 'Awa Diop');
}, 180_000);
afterAll(async () => {
  await api.fermer();
  await rm(dossier, { recursive: true, force: true });
});

const envoyer = (qui: Client, face: string, image: Buffer = JPEG, type = 'image/jpeg') =>
  qui.site('post', `/v1/identite/images/${face}`).set('Content-Type', type).send(image);
const envoyees = async (qui: Client, faces: string[]) => {
  const fichiers: Record<string, string> = {};
  for (const face of faces) {
    const corps = await lireCorps(envoyer(qui, face).expect(201));
    fichiers[face] = conforme(schemaImageEnvoyee, corps).idFichier;
  }
  return fichiers;
};
const demander = (qui: Client, fichiers: object, reste: object = {}) =>
  qui.site('post', '/v1/identite/demandes', { typeDocument: 'passeport', codePays: 'cd', fichiers, ...reste });
const etat = async (qui: Client) => conforme(schemaIdentite, await lireCorps(qui.site('get', '/v1/identite').expect(200)));
const file = async (requete = '') =>
  conforme(
    schemaVerifications,
    await lireCorps(conformite.site('get', `/v1/verifications-identite${requete}`).expect(200)),
  ).donnees;
const decider = (id: string, corps: object, qui = conformite): request.Test =>
  qui.site('post', `/v1/verifications-identite/${id}/decision`, corps);
const fichiersDuDossier = async () =>
  (await readdir(dossier, { recursive: true, withFileTypes: true }))
    .filter((entree) => entree.isFile())
    .map((entree) => join(entree.parentPath, entree.name));
const actionsAudit = async (idEntite: string, entite = 'verificationsIdentite') =>
  (await EvenementAudit.findAll({ where: { entite, idEntite }, order: [['idEvenementAudit', 'ASC']] })).map(
    ({ action }) => action,
  );

describe('images', () => {
  it('sont réservées à un client connecté', async () => {
    expect(codeErreur(await navigateur(api.app)('get', '/v1/identite').expect(401))).toBe('NON_AUTHENTIFIE');
    const visiteur = { ...client, site: navigateur(api.app) };
    await envoyer(visiteur, 'recto').expect(401);
    expect(await Fichier.count()).toBe(0);
  });

  it("refusent un autre format, même sous un type d'image", async () => {
    for (const [contenu, type] of [
      [Buffer.from('<svg/>'), 'image/png'],
      [JPEG, 'application/pdf'],
      [Buffer.alloc(0), 'image/jpeg'],
    ] as const) {
      expect(codeErreur(await envoyer(client, 'recto', contenu, type).expect(422))).toBe('FORMAT_IMAGE_REFUSE');
    }
    await envoyer(client, 'profil').expect(422);
  });

  it('respectent la taille réglée dans le back-office', async () => {
    const lourde = Buffer.concat([JPEG, Buffer.alloc(2 * 1024 * 1024)]);
    await envoyer(client, 'recto', lourde).expect(201);
    const cle = { cle: 'fichiers.tailleMaxKycMo' };
    await Parametre.update({ valeur: 1 }, { where: cle });
    api.contexte.configuration.invalider();
    expect(codeErreur(await envoyer(client, 'recto', lourde).expect(413))).toBe('REQUETE_TROP_VOLUMINEUSE');
    await Parametre.update({ valeur: 5 }, { where: cle });
    api.contexte.configuration.invalider();
  });

  it('sont chiffrées dans le stockage et illisibles si elles sont échangées', async () => {
    const { recto = '', verso = '' } = await envoyees(client, ['recto', 'verso']);
    for (const chemin of await fichiersDuDossier()) {
      const contenu = await readFile(chemin);
      expect(contenu.includes('contenu tres reconnaissable')).toBe(false);
      expect(contenu.subarray(0, 3).equals(JPEG.subarray(0, 3))).toBe(false);
    }
    expect((await api.contexte.fichiers.lire(recto)).contenu.equals(JPEG)).toBe(true);

    const [a, b] = await Fichier.findAll({ where: { idFichier: [recto, verso] } });
    const chemin = (fichier?: Fichier) => join(dossier, `${fichier?.cheminStockage ?? ''}.bin`);
    await writeFile(chemin(a), await readFile(chemin(b)));
    await expect(api.contexte.fichiers.lire(a?.idFichier ?? '')).rejects.toThrow();
  });

  it('ne gardent que les six dernières sans demande', async () => {
    for (let rang = 0; rang < 7; rang += 1) await envoyer(client, 'selfie', PNG, 'image/png').expect(201);
    expect(await Fichier.count()).toBe(6);
    expect(await fichiersDuDossier()).toHaveLength(6);
  });
});

describe('demande', () => {
  it('exige les images du document choisi, toutes du client et de la bonne nature', async () => {
    const autre = await creerClient(api, 'aline@exemple.test');
    const { recto = '', selfie = '' } = await envoyees(client, ['recto', 'selfie']);
    const etranger = await envoyees(autre, ['recto']);
    for (const fichiers of [
      { recto },
      { recto, selfie, verso: '1' },
      { recto: selfie, selfie: recto },
      { recto: etranger.recto, selfie },
      { recto: '999999', selfie },
    ]) {
      await demander(client, fichiers).expect(422);
    }
    await demander(client, { recto, verso: recto, selfie }, { typeDocument: 'carteElecteur' }).expect(422);
    await demander(client, { recto, selfie }, { codePays: 'zz' }).expect(422);
    await demander(client, { recto, selfie }, { dateNaissance: '2999-01-01' }).expect(422);
    expect(await VerificationIdentite.count()).toBe(0);
    expect(await etat(client)).toEqual({ niveau: 0, etat: 'nonVerifiee', demande: null });
  });

  it('refuse le niveau 2 avant le niveau 1', async () => {
    const fichiers = await envoyees(client, ['justificatif']);
    const reponse = await demander(client, fichiers, { typeDocument: 'justificatifDomicile' }).expect(409);
    expect(codeErreur(reponse)).toBe('IDENTITE_NON_VERIFIEE');
  });

  it("n'en crée qu'une pour deux envois simultanés, et conserve ses images", async () => {
    const fichiers = await envoyees(client, ['recto', 'selfie']);
    const reponses = await Promise.all([1, 2].map(() => demander(client, fichiers, { dateNaissance: '1995-04-18' })));
    expect(reponses.map(({ status }) => status).sort()).toEqual([201, 409]);
    expect(await etat(client)).toMatchObject({
      niveau: 0,
      etat: 'enAttente',
      demande: { typeDocument: 'passeport', statut: 'enAttente', motif: null, dateDecision: null },
    });
    await Fichier.update({ dateSuppressionPrevue: new Date(0) }, { where: { dateSuppressionPrevue: null } });
    await Fichier.update({ dateSuppressionPrevue: null }, { where: { idFichier: Object.values(fichiers) } });
  });

  it("efface les images échues, jamais celles d'une demande", async () => {
    const { idUtilisateur } = client;
    await Fichier.update({ dateSuppressionPrevue: new Date(0) }, { where: { categorie: 'justificatifDomicile' } });
    const avant = await Fichier.count({ where: { idUtilisateur } });
    expect(await api.contexte.tachesPlanifiees.executer('donnees.effacer')).toBe('reussie');
    expect(await Fichier.count({ where: { idUtilisateur } })).toBe(avant - 1);
    expect(await Fichier.count({ where: { dateSuppressionPrevue: null } })).toBe(2);
    expect(await fichiersDuDossier()).toHaveLength(await Fichier.count());
  });
});

describe('examen', () => {
  let id: string;
  beforeAll(async () => {
    id = (await file())[0]?.idVerificationIdentite ?? '';
  });

  it('suit les permissions du rôle', async () => {
    await marketing.site('get', '/v1/verifications-identite').expect(403);
    await marketing.site('get', `/v1/verifications-identite/${id}/images/recto`).expect(403);
    await client.site('get', '/v1/verifications-identite').expect(401);
    await agent.site('get', `/v1/verifications-identite/${id}`).expect(200);
    const refus = await decider(id, { decision: 'valider', controles: COMPLETS }, agent).expect(403);
    expect(codeErreur(refus)).toBe('PERMISSION_REFUSEE');
  });

  it('montre la demande et ses images, et trace leur lecture', async () => {
    const chemin = `/v1/verifications-identite/${id}`;
    const detail = conforme(schemaVerification, await lireCorps(conformite.site('get', chemin).expect(200)));
    expect(detail).toMatchObject({
      client: { idUtilisateur: client.idUtilisateur, prenom: 'Roland', nom: 'Rugenge' },
      pays: { codeIso2: 'cd' },
      nomDeclare: 'Roland Rugenge',
      dateNaissance: '1995-04-18',
      faces: ['recto', 'selfie'],
      controlesAttendus: ['documentValide', 'nomIdentique', 'visageIdentique', 'clientMajeur'],
      controles: null,
    });
    const image = await conformite.site('get', `${chemin}/images/recto`).buffer(true).expect(200);
    expect(image.headers).toMatchObject({
      'content-type': 'image/jpeg',
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    });
    expect((image.body as Buffer).equals(JPEG)).toBe(true);
    await conformite.site('get', `${chemin}/images/verso`).expect(404);
    expect(await actionsAudit(id)).toEqual(['identite.demandee', 'identite.imageConsultee']);
  });

  it('refuse de valider sans tous les contrôles, ou de refuser sans motif', async () => {
    const incomplete = { decision: 'valider', controles: { ...COMPLETS, visageIdentique: false } };
    const reponse = await decider(id, incomplete).expect(422);
    expect(reponse.body).toMatchObject({
      erreur: { code: 'CONTROLES_INCOMPLETS', details: { controles: ['visageIdentique'] } },
    });
    await decider(id, { decision: 'refuser', controles: {} }).expect(422);
    expect((await etat(client)).etat).toBe('enAttente');
  });

  it('refuse avec un motif envoyé au client, qui peut recommencer', async () => {
    const motif = 'la photo du recto est floue';
    const corps = await lireCorps(decider(id, { decision: 'refuser', controles: {}, motif }).expect(200));
    expect(conforme(schemaVerification, corps)).toMatchObject({ statut: 'refusee', motif, examinateur: 'Esther Safari' });
    expect(await etat(client)).toMatchObject({ niveau: 0, etat: 'refusee', demande: { motif } });
    expect((await api.dernierEmail('roland@exemple.test')).texte).toContain(motif);
    expect(codeErreur(await decider(id, { decision: 'refuser', controles: {}, motif }).expect(409))).toBe(
      'VERIFICATION_DEJA_TRAITEE',
    );

    await demander(client, await envoyees(client, ['recto', 'selfie'])).expect(201);
    const [seconde] = await file();
    const suite = { decision: 'demanderDocument', controles: {}, motif: 'le document est expiré' };
    await decider(seconde?.idVerificationIdentite ?? '', suite).expect(200);
    expect((await etat(client)).etat).toBe('documentDemande');
  });

  it('valide une seule fois, relève le niveau et prévient le client', async () => {
    const faces = ['recto', 'verso', 'selfie'];
    await demander(client, await envoyees(client, faces), { typeDocument: 'carteElecteur' }).expect(201);
    const [demande] = await file();
    const cible = demande?.idVerificationIdentite ?? '';
    const reponses = await Promise.all([1, 2].map(() => decider(cible, { decision: 'valider', controles: COMPLETS })));
    expect(reponses.map(({ status }) => status).sort()).toEqual([200, 409]);
    expect(await etat(client)).toMatchObject({ niveau: 1, etat: 'verifiee', demande: { statut: 'validee' } });
    expect((await api.dernierEmail('roland@exemple.test')).objet).toBe('Votre identité est vérifiée');
    const trace = await EvenementAudit.findOne({ where: { action: 'identite.validee' }, rejectOnEmpty: true });
    expect(trace).toMatchObject({ valeurAvant: { niveau: 0 }, valeurApres: { niveau: 1, controles: COMPLETS } });

    const encore = await demander(client, await envoyees(client, ['recto', 'selfie'])).expect(409);
    expect(codeErreur(encore)).toBe('IDENTITE_DEJA_VERIFIEE');
  });

  it('atteint le niveau 2 avec un justificatif de domicile, sans perdre le niveau 1 en attendant', async () => {
    const fichiers = await envoyees(client, ['justificatif']);
    await demander(client, fichiers, { typeDocument: 'justificatifDomicile' }).expect(201);
    expect(await etat(client)).toMatchObject({ niveau: 1, etat: 'verifiee', demande: { statut: 'enAttente' } });
    const [demande] = await file();
    const controles = { documentValide: true, nomIdentique: true };
    await decider(demande?.idVerificationIdentite ?? '', { decision: 'valider', controles }).expect(200);
    expect((await etat(client)).niveau).toBe(2);
  });

  it('résume la file et liste les demandes traitées', async () => {
    const corps = await lireCorps(conformite.site('get', '/v1/verifications-identite/resume').expect(200));
    expect(conforme(schemaResumeVerifications, corps)).toEqual({
      enAttente: 0,
      delaiMoyenMinutes: 0,
      delaiCibleHeures: 24,
      valideesAujourdhui: 2,
      refuseesAujourdhui: 1,
    });
    expect(await file()).toEqual([]);
    const traitees = await file(`?etat=traitees&idUtilisateur=${client.idUtilisateur}`);
    expect(traitees.map(({ statut }) => statut)).toEqual(['validee', 'validee', 'nouveauDocumentDemande', 'refusee']);
    const page = await lireCorps(conformite.site('get', '/v1/verifications-identite?etat=traitees&limite=3').expect(200));
    const { curseurSuivant } = conforme(schemaVerifications, page);
    expect(await file(`?etat=traitees&limite=3&curseur=${curseurSuivant ?? ''}`)).toHaveLength(1);
  });
});

describe('clients', () => {
  const lister = async (requete = '') =>
    conforme(schemaClients, await lireCorps(conformite.site('get', `/v1/clients${requete}`).expect(200)));
  const fiche = (suite = '') => `/v1/clients/${client.idUtilisateur}${suite}`;

  it('se listent par état, pays et nom, sans email en clair', async () => {
    const tous = await lister();
    expect(tous.total).toBe(2);
    expect(JSON.stringify(tous)).not.toContain('roland@');
    expect(tous.donnees[1]).toMatchObject({ etatIdentite: 'verifiee', volumeUsd: '0', nombreOrdres: 0, statut: 'actif' });
    expect((await lister('?etat=verifies')).total).toBe(1);
    expect((await lister('?etat=enAttente')).total).toBe(0);
    expect((await lister('?etat=suspendus')).total).toBe(0);
    expect((await lister('?pays=cd&recherche=roland%20rug')).total).toBe(2);
    expect((await lister('?recherche=aline@')).total).toBe(1);
    expect((await lister('?recherche=%25%25')).total).toBe(0);
    expect((await lister('?pays=cm')).total).toBe(0);
    const page = await lister('?limite=1');
    expect((await lister(`?limite=1&curseur=${page.curseurSuivant ?? ''}`)).donnees[0]?.idUtilisateur).toBe(
      client.idUtilisateur,
    );
    await marketing.site('get', '/v1/clients').expect(403);
  });

  it('ont une fiche, des opérations et des connexions', async () => {
    const corps = await lireCorps(conformite.site('get', fiche()).expect(200));
    expect(conforme(schemaClient, corps)).toMatchObject({
      emailMasque: 'r•••••@exemple.test',
      telephoneMasque: '+243 •••• 678',
      niveauVerification: 2,
      parrain: null,
      soldes: [],
      gainsParrainage: { codeDevise: 'USD', montant: '0' },
    });
    const operations = await lireCorps(conformite.site('get', fiche('/operations')).expect(200));
    expect(conforme(schemaOperations, operations).total).toBe(0);
    await navigateur(api.app)('post', '/v1/auth/connexion', { email: 'roland@exemple.test', motDePasse: 'faux' });
    const connexions = await lireCorps(conformite.site('get', fiche('/connexions')).expect(200));
    expect(conforme(schemaConnexions, connexions).donnees[0]).toMatchObject({ estReussie: false, motifEchec: 'motDePasse' });
    for (const suite of ['', '/operations', '/connexions', '/notes']) {
      await conformite.site('get', `/v1/clients/999999${suite}`).expect(404);
    }
  });

  it('reçoivent des notes internes, sauf avec un accès en lecture', async () => {
    const note = { contenu: 'Client joint par WhatsApp.' };
    await conformite.site('post', fiche('/notes'), note).expect(204);
    await agent.site('post', fiche('/notes'), note).expect(403);
    const corps = await lireCorps(agent.site('get', fiche('/notes')).expect(200));
    expect(conforme(schemaNotes, corps).donnees).toEqual([expect.objectContaining({ ...note, auteur: 'Esther Safari' })]);
  });

  it('se suspendent avec un motif : les sessions sont fermées, puis le compte est réactivé', async () => {
    const motif = 'activité inhabituelle';
    await agent.site('post', fiche('/suspension'), { motif }).expect(403);
    await conformite.site('post', fiche('/suspension'), {}).expect(422);
    await conformite.site('post', fiche('/suspension'), { motif }).expect(204);
    await client.site('get', '/v1/identite').expect(401);
    const { idUtilisateur } = client;
    expect(await Session.count({ where: { idUtilisateur, dateRevocation: null } })).toBe(0);
    expect((await lister('?etat=suspendus')).total).toBe(1);
    const connexion = { email: 'roland@exemple.test', motDePasse: 'Kivu2026' };
    const refus = await navigateur(api.app)('post', '/v1/auth/connexion', connexion).expect(403);
    expect(codeErreur(refus)).toBe('COMPTE_SUSPENDU');
    expect(codeErreur(await conformite.site('post', fiche('/suspension'), { motif }).expect(409))).toBe(
      'STATUT_INCOMPATIBLE',
    );

    await conformite.site('post', fiche('/reactivation'), { motif: 'vérifié avec le client' }).expect(204);
    expect(await Utilisateur.findByPk(idUtilisateur)).toMatchObject({ statut: 'actif', motifSuspension: null });
    expect(await actionsAudit(idUtilisateur, 'utilisateurs')).toEqual(
      expect.arrayContaining(['client.suspendu', 'client.reactive']),
    );
    expect(await api.contexte.audit.verifierChaine()).toMatchObject({ estIntacte: true });
  });
});
