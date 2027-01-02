import type { Response } from 'superagent';
import { EvenementAudit, Fichier, Notification, ReponseType, Ticket, Utilisateur } from '../../src/db/models';
import {
  schemaPieceEnvoyee,
  schemaReponsesTypes,
  schemaResumeSupport,
  schemaTicket,
  schemaTickets,
  schemaTicketsSupport,
  schemaTicketSupport,
} from '../../src/modules/support/support.schema';
import { codeErreur, conforme, lireCorps, preparerApi, type Api } from './outils/base';
import { creerClient, type Client } from './outils/client';
import { creerEquipe, type Membre } from './outils/equipe';
import { ajouterCompte, attendu, creer, ouvrirOperations } from './outils/operations';

const PNG = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.from('capture')]);
const MESSAGE = "J'ai payé il y a 30 minutes et rien n'a bougé.";

let api: Api;
let client: Client;
let autre: Client;
let esther: Membre;
let collegue: Membre;
let auditeur: Membre;
let marketing: Membre;

beforeAll(async () => {
  api = await preparerApi('support');
  await ouvrirOperations(api);
  client = await creerClient(api, 'client@exemple.test');
  autre = await creerClient(api, 'autre@exemple.test');
  await Utilisateur.update({ prenom: 'Aline', nom: 'Mukendi' }, { where: { idUtilisateur: autre.idUtilisateur } });
  const equipe = await creerEquipe(api);
  esther = await equipe.inviter('esther@exemple.test', 'supportConformite', 'Esther Safari');
  collegue = await equipe.inviter('didier@exemple.test', 'supportConformite');
  auditeur = await equipe.inviter('olga@exemple.test', 'auditeur', 'Olga Mbuyi');
  marketing = await equipe.inviter('awa@exemple.test', 'marketingContenu', 'Awa Diop');
}, 180_000);
afterAll(() => api.fermer());
beforeEach(() => {
  api.emails.length = 0;
});

const ouvrir = async ({ site }: Client, surcharge: object = {}) => {
  const corps = { categorie: 'achat', sujet: 'Achat en vérification', contenu: MESSAGE, ...surcharge };
  return conforme(schemaTicket, await lireCorps(site('post', '/v1/tickets', corps).expect(201)));
};
const lire = async ({ site }: Client, reference: string) =>
  conforme(schemaTicket, await lireCorps(site('get', `/v1/tickets/${reference}`).expect(200)));
const lireEquipe = async ({ site }: Membre, reference: string) =>
  conforme(schemaTicketSupport, await lireCorps(site('get', `/v1/support/tickets/${reference}`).expect(200)));
const lister = async ({ site }: Membre, requete = '') =>
  conforme(schemaTicketsSupport, await lireCorps(site('get', `/v1/support/tickets${requete}`).expect(200)));
const agir = ({ site }: Membre, reference: string, action: string, corps: object = {}) =>
  site('post', `/v1/support/tickets/${reference}/${action}`, corps);
const joindre = async ({ site }: Client | Membre, chemin = '/v1/tickets/pieces') => {
  const envoi = site('post', chemin).set('Content-Type', 'image/png').send(PNG).expect(201);
  return conforme(schemaPieceEnvoyee, await lireCorps(envoi)).idFichier;
};
const lireImage = (reponse: Response) => Buffer.from(reponse.body as Buffer);

describe('demandes du client', () => {
  it('ouvre une demande liée à une opération, avec une capture', async () => {
    const { reference: operation } = await creer(client, 'achats', {
      symbole: 'USDT',
      montantFiat: '50',
      idCompteMobileMoney: await ajouterCompte(client),
      attendu: attendu('52.5', '50'),
    });
    const idFichier = await joindre(client);
    const ticket = await ouvrir(client, { operation, fichiers: [idFichier] });
    expect(ticket).toMatchObject({ statut: 'ouvert', operation, sujet: 'Achat en vérification' });
    expect(ticket.reference).toMatch(/^T-\d{4,}$/);
    expect(ticket.messages).toHaveLength(1);
    expect(ticket.messages[0]).toMatchObject({
      auteur: 'client',
      contenu: MESSAGE,
      pieces: [{ typeMime: 'image/png' }],
    });
    expect((await Fichier.findByPk(idFichier))?.dateSuppressionPrevue).toBeNull();

    const chemin = `/v1/tickets/${ticket.reference}/pieces/${ticket.messages[0]?.pieces[0]?.idPieceJointe}`;
    expect(lireImage(await client.site('get', chemin).expect(200)).equals(PNG)).toBe(true);
    await autre.site('get', chemin).expect(404);

    // L'opération d'un autre client et une image déjà jointe sont refusées, sans rien créer.
    const avant = await Ticket.count();
    const corps = { categorie: 'achat', sujet: 'Essai', contenu: MESSAGE };
    await autre.site('post', '/v1/tickets', { ...corps, operation }).expect(404);
    for (const expediteur of [client, autre]) {
      const refus = await expediteur.site('post', '/v1/tickets', { ...corps, fichiers: [idFichier] }).expect(422);
      expect(codeErreur(refus)).toBe('VALIDATION_ECHOUEE');
    }
    expect(await Ticket.count()).toBe(avant);
  });

  it("garde les demandes d'un client pour lui, page par page", async () => {
    const { reference } = await ouvrir(autre);
    const seconde = await ouvrir(autre, { categorie: 'compte', sujet: 'Changer de numéro' });
    const page = conforme(schemaTickets, await lireCorps(autre.site('get', '/v1/tickets?limite=1').expect(200)));
    expect(page.donnees.map((ticket) => ticket.reference)).toEqual([seconde.reference]);
    const suite = await lireCorps(autre.site('get', `/v1/tickets?limite=1&curseur=${page.curseurSuivant}`).expect(200));
    expect(conforme(schemaTickets, suite)).toMatchObject({ donnees: [{ reference }], curseurSuivant: null });
    await client.site('get', `/v1/tickets/${reference}`).expect(404);
    await client.site('post', `/v1/tickets/${reference}/messages`, { contenu: MESSAGE }).expect(404);
    await autre.site('post', '/v1/tickets', { categorie: 'achat', sujet: 'Essai', contenu: ' ' }).expect(422);
  });
});

describe("file de l'équipe", () => {
  it('répond, prévient le client, puis résout ; un nouveau message rouvre la demande', async () => {
    const { reference } = await ouvrir(client);
    const reponse = {
      contenu: 'Votre paiement a bien été reçu.',
      fichiers: [await joindre(esther, '/v1/support/pieces')],
    };
    const corps = await lireCorps(agir(esther, reference, 'messages', reponse).expect(200));
    const repondu = conforme(schemaTicketSupport, corps);
    expect(repondu).toMatchObject({
      statut: 'enAttenteClient',
      membre: { nom: 'Esther Safari' },
      client: { nom: 'Roland Rugenge' },
      canal: 'web',
    });
    expect(repondu.messages[1]).toMatchObject({
      auteur: 'membre',
      membre: { nom: 'Esther Safari' },
      estNoteInterne: false,
    });
    const email = await api.dernierEmail('client@exemple.test');
    expect(email.objet).toBe(`Réponse à votre demande ${reference}`);
    const annonce = await Notification.findOne({ where: { code: 'reponseAssistance' }, rejectOnEmpty: true });
    expect(annonce).toMatchObject({ lien: reference, contenu: `Demande ${reference} : Achat en vérification.` });

    const vu = await lire(client, reference);
    // Le client ne connaît pas le nom du membre.
    expect(vu.messages[1]).toMatchObject({ auteur: 'equipe', contenu: 'Votre paiement a bien été reçu.' });
    expect(JSON.stringify(vu)).not.toContain('Esther');

    await agir(esther, reference, 'resolution').expect(200);
    expect(codeErreur(await agir(esther, reference, 'resolution').expect(409))).toBe('STATUT_INCOMPATIBLE');
    expect((await lister(esther, '?vue=resolus')).donnees.map((ticket) => ticket.reference)).toEqual([reference]);
    await client.site('post', `/v1/tickets/${reference}/messages`, { contenu: 'Toujours rien.' }).expect(201);
    const rouvert = await Ticket.findOne({ where: { reference }, rejectOnEmpty: true });
    expect(rouvert).toMatchObject({ statut: 'ouvert', dateResolution: null });
  });

  it('cache les notes internes au client, et ne le prévient pas', async () => {
    const { reference, dateDernierMessage } = await ouvrir(client);
    const fichiers = [await joindre(esther, '/v1/support/pieces')];
    const note = { contenu: 'Vérifier le numéro.', estNoteInterne: true, fichiers };
    const ticket = conforme(
      schemaTicketSupport,
      await lireCorps(agir(esther, reference, 'messages', note).expect(200)),
    );
    expect(ticket).toMatchObject({ statut: 'ouvert', membre: null });
    expect(ticket.messages[1]).toMatchObject({ estNoteInterne: true });
    await api.contexte.taches.attendre();
    expect(api.emails).toEqual([]);
    const vu = await lire(client, reference);
    expect(vu.messages).toHaveLength(1);
    expect(vu.dateDernierMessage).toBe(dateDernierMessage);

    const idPieceJointe = ticket.messages[1]?.pieces[0]?.idPieceJointe;
    await client.site('get', `/v1/tickets/${reference}/pieces/${idPieceJointe}`).expect(404);
    await esther.site('get', `/v1/support/tickets/${reference}/pieces/${idPieceJointe}`).expect(200);
    expect(await EvenementAudit.count({ where: { action: 'support.pieceConsultee' } })).toBe(1);
  });

  it("n'a qu'un responsable, sauf reprise, et compte les demandes", async () => {
    const { reference } = await ouvrir(client);
    await agir(esther, reference, 'prise-en-charge').expect(200);
    await agir(esther, reference, 'prise-en-charge').expect(200);
    expect(codeErreur(await agir(collegue, reference, 'prise-en-charge').expect(409))).toBe('DEMANDE_DEJA_PRISE');
    await agir(collegue, reference, 'prise-en-charge', { reprendre: true }).expect(200);
    expect((await lireEquipe(esther, reference)).membre?.nom).toBe('Didier Bisimwa');
    expect((await lister(collegue, '?vue=aMoi')).donnees.map((ticket) => ticket.reference)).toEqual([reference]);
    const resume = conforme(
      schemaResumeSupport,
      await lireCorps(collegue.site('get', '/v1/support/resume').expect(200)),
    );
    expect(resume.aMoi).toBe(1);
    const ouverts = await Ticket.count({ where: { statut: ['ouvert', 'enAttenteClient'] } });
    expect(resume.ouverts).toBe(ouverts);
    expect(resume.aTraiter).toBe(await Ticket.count({ where: { statut: 'ouvert' } }));
  });

  it('cherche par référence, sujet, client et opération, sans joker', async () => {
    const { reference } = await ouvrir(autre, { sujet: 'Retrait à 50 % bloqué' });
    const trouver = async (recherche: string) =>
      (await lister(esther, `?limite=100&recherche=${encodeURIComponent(recherche)}`)).donnees;
    expect((await trouver(reference.toLowerCase())).map((ticket) => ticket.reference)).toEqual([reference]);
    expect((await trouver('50 %')).map((ticket) => ticket.reference)).toEqual([reference]);
    expect((await trouver('Aline Muk')).every(({ client: { nom } }) => nom === 'Aline Mukendi')).toBe(true);
    expect((await trouver('Aline Muk')).length).toBeGreaterThan(0);
    const avecOperation = (await trouver('CE-')).map(({ operation }) => operation);
    expect(avecOperation.length).toBeGreaterThan(0);
    expect(avecOperation).not.toContain(null);
    expect(await trouver('%%')).toEqual([]);
    expect(await trouver("O'Neil")).toEqual([]);
  });

  it('propose les réponses types actives', async () => {
    await ReponseType.create({ titre: 'Paiement reçu', contenu: 'Bonjour {{prenom}}', categorie: 'achat' });
    await ReponseType.create({ titre: 'Ancienne', contenu: 'Texte', estActive: false });
    const corps = await lireCorps(esther.site('get', '/v1/support/reponses-types').expect(200));
    expect(conforme(schemaReponsesTypes, corps).donnees.map(({ titre }) => titre)).toEqual(['Paiement reçu']);
  });

  it('respecte les permissions et refuse une demande fermée', async () => {
    const { reference } = await ouvrir(client);
    await auditeur.site('get', `/v1/support/tickets/${reference}`).expect(200);
    await agir(auditeur, reference, 'messages', { contenu: 'Essai' }).expect(403);
    await marketing.site('get', '/v1/support/tickets').expect(403);
    await esther.site('get', '/v1/support/tickets/T-00000').expect(404);
    await Ticket.update({ statut: 'ferme' }, { where: { reference } });
    const refus = await client.site('post', `/v1/tickets/${reference}/messages`, { contenu: MESSAGE }).expect(409);
    expect(codeErreur(refus)).toBe('DEMANDE_FERMEE');
  });
});
