import { Appareil, EnvoiMessage, EvenementAudit, Notification, Utilisateur } from '../../src/db/models';
import type { z } from '../../src/lib/zod';
import { APPAREIL_INCONNU, RefusDefinitif, type Message } from '../../src/modules/notifications/messagerie';
import {
  schemaFiles,
  schemaNonLues,
  schemaNotifications,
  schemaPreferences,
  schemaRelance,
} from '../../src/modules/notifications/notifications.schema';
import { codeErreur, conforme, lireCorps, navigateur, preparerApi, type Api } from './outils/base';
import { creerClient, type Client } from './outils/client';
import { creerEquipe, type Membre } from './outils/equipe';
import { ajouterCompte, attendu, creer, ouvrirOperations } from './outils/operations';

const JETON = 'ExponentPushToken[telephone-essai]';
const MINUTE_MS = 60_000;

let api: Api;
let client: Client;
let autre: Client;
let admin: Membre;
let marketing: Membre;
let refusPush: Error | undefined;
const pushs: Message[] = [];

beforeAll(async () => {
  api = await preparerApi('notifications', {
    transporteurPush: (message) => {
      if (refusPush) return Promise.reject(refusPush);
      pushs.push(message);
      return Promise.resolve({ idExterne: 'recu' });
    },
  });
  await ouvrirOperations(api);
  client = await creerClient(api, 'client@exemple.test');
  autre = await creerClient(api, 'autre@exemple.test');
  const equipe = await creerEquipe(api);
  admin = equipe.admin;
  marketing = await equipe.inviter('awa@exemple.test', 'marketingContenu', 'Awa Diop');
}, 180_000);
afterAll(() => api.fermer());
beforeEach(async () => {
  refusPush = undefined;
  api.courrier.panne = undefined;
  pushs.length = 0;
  api.emails.length = 0;
  await Notification.destroy({ where: {} });
  await EnvoiMessage.destroy({ where: {} });
});

const lister = async ({ site }: Client, requete = ''): Promise<z.output<typeof schemaNotifications>> =>
  conforme(schemaNotifications, await lireCorps(site('get', `/v1/notifications${requete}`).expect(200)));
const annoncer = async (
  { idUtilisateur }: Client,
  code: 'identiteRefusee' | 'motDePasseModifie' = 'identiteRefusee',
) => {
  api.contexte.notifications.annoncer(code, idUtilisateur, { variables: () => ({ motif: 'photo illisible' }) });
  await api.contexte.taches.attendre();
};
const lireFiles = async () =>
  conforme(schemaFiles, await lireCorps(admin.site('get', '/v1/files-messages').expect(200))).donnees;
const dernierEnvoi = () => EnvoiMessage.findOne({ order: [['idEnvoiMessage', 'DESC']], rejectOnEmpty: true });
const avancer = (suivi: EnvoiMessage) => suivi.update({ dateProchainEssai: new Date(Date.now() - 1000) });

describe('centre de notifications', () => {
  it("garde l'annonce, compte les non lues et les marque comme lues", async () => {
    await annoncer(client);
    await annoncer(client, 'motDePasseModifie');
    const liste = await lister(client);
    expect(liste.nonLues).toBe(2);
    expect(liste.donnees.map(({ code }) => code)).toEqual(['motDePasseModifie', 'identiteRefusee']);
    expect(liste.donnees[1]).toMatchObject({
      categorie: 'securite',
      titre: "Vérification d'identité refusée",
      contenu: 'photo illisible. Vous pouvez renvoyer vos documents.',
      reference: null,
      estLue: false,
    });
    const id = liste.donnees[0]?.idNotification;
    const lecture = await lireCorps(
      client.site('post', '/v1/notifications/lecture', { idNotifications: [id] }).expect(200),
    );
    expect(conforme(schemaNonLues, lecture).nonLues).toBe(1);
    expect((await lister(client, '?nonLues=true')).donnees.map(({ code }) => code)).toEqual(['identiteRefusee']);
    const reste = await lireCorps(client.site('post', '/v1/notifications/lecture', {}).expect(200));
    expect(reste).toEqual({ nonLues: 0 });
    expect((await lister(client, '?nonLues=false')).donnees).toHaveLength(2);
  });

  it('pagine et filtre par catégorie', async () => {
    for (let i = 0; i < 3; i += 1) await annoncer(client);
    const premiere = await lister(client, '?limite=2');
    expect(premiere.donnees).toHaveLength(2);
    const suite = await lister(client, `?limite=2&curseur=${premiere.curseurSuivant}`);
    expect(suite.donnees).toHaveLength(1);
    expect(suite.curseurSuivant).toBeNull();
    expect((await lister(client, '?categorie=operations')).donnees).toEqual([]);
  });

  it("ne montre ni ne modifie les notifications d'un autre client", async () => {
    await annoncer(client);
    const { donnees } = await lister(client);
    expect((await lister(autre)).donnees).toEqual([]);
    await autre
      .site('post', '/v1/notifications/lecture', { idNotifications: [donnees[0]?.idNotification] })
      .expect(200);
    expect((await lister(client)).nonLues).toBe(1);
    await navigateur(api.app)('get', '/v1/notifications').expect(401);
  });

  it("annonce un achat déclaré, puis l'expiration d'un autre, avec la référence", async () => {
    const idCompteMobileMoney = await ajouterCompte(client);
    const acheter = async () => {
      const { reference } = await creer(client, 'achats', {
        symbole: 'USDT',
        montantFiat: '50',
        idCompteMobileMoney,
        attendu: attendu('52.5', '50'),
      });
      return reference;
    };
    const payee = await acheter();
    const payer = () =>
      client.site('post', `/v1/operations/${payee}/paiement`, { idTransaction: 'MP000001' }).expect(200);
    await payer();
    await payer();
    const oubliee = await acheter();
    await api.contexte.sequelize.query(
      `UPDATE operations SET dateExpiration = '2026-01-01' WHERE reference = :oubliee`,
      { replacements: { oubliee } },
    );
    await api.contexte.operations.expirer();
    await api.contexte.taches.attendre();
    const { donnees } = await lister(client);
    expect(donnees.map(({ code, reference }) => [code, reference])).toEqual([
      ['operationExpiree', oubliee],
      ['paiementEnVerification', payee],
    ]);
    // Ces deux annonces n'ont pas d'email.
    expect(api.emails).toEqual([]);
  });

  it('écrit dans la langue du client', async () => {
    await Utilisateur.update({ langue: 'en' }, { where: { idUtilisateur: autre.idUtilisateur } });
    await annoncer(autre, 'motDePasseModifie');
    expect((await lister(autre)).donnees[0]?.titre).toBe('Password changed');
  });
});

describe('préférences', () => {
  const lire = async ({ site }: Client) =>
    conforme(schemaPreferences, await lireCorps(site('get', '/v1/notifications/preferences').expect(200)));
  const modifier = ({ site }: Client, corps: object) => site('patch', '/v1/notifications/preferences', corps);

  it('propose des réglages par défaut et garde les choix', async () => {
    const { donnees, canaux } = await lire(client);
    expect(canaux).toEqual({ application: true, email: true, sms: false });
    expect(donnees.map(({ categorie, parApplication, parEmail }) => [categorie, parApplication, parEmail])).toEqual([
      ['operations', true, true],
      ['securite', true, true],
      ['parrainage', true, false],
      ['annonces', false, false],
    ]);
    const corps = await lireCorps(modifier(client, { categorie: 'parrainage', parApplication: false }).expect(200));
    const attendues = { categorie: 'parrainage', parApplication: false, parEmail: false, parSms: false };
    expect(conforme(schemaPreferences, corps).donnees[2]).toMatchObject(attendues);
    await modifier(client, { categorie: 'parrainage', parEmail: true }).expect(200);
    expect((await lire(client)).donnees[2]).toMatchObject({ ...attendues, parEmail: true });
    expect((await lire(autre)).donnees[2]).toMatchObject({ parApplication: true });
  });

  it("refuse de couper un canal de sécurité ou d'activer les SMS", async () => {
    for (const corps of [
      { categorie: 'securite', parEmail: false },
      { categorie: 'operations', parApplication: false },
      { categorie: 'annonces', parSms: true },
      { categorie: 'annonces' },
    ]) {
      expect(codeErreur(await modifier(client, corps).expect(422))).toBe('VALIDATION_ECHOUEE');
    }
  });

  it("n'envoie pas l'email d'une opération quand il est coupé", async () => {
    await modifier(client, { categorie: 'operations', parEmail: false }).expect(200);
    const { idUtilisateur } = client;
    api.contexte.notifications.annoncer('retraitEnvoye', idUtilisateur, {
      variables: () => ({ montant: '5', crypto: 'USDT', adresse: 'TJRabPr', txid: '3b1f' }),
    });
    await api.contexte.taches.attendre();
    expect(api.emails).toEqual([]);
    expect((await lister(client)).donnees).toHaveLength(1);
    await modifier(client, { categorie: 'operations', parEmail: true }).expect(200);
  });
});

describe('téléphone', () => {
  const poserAppareil = (plateforme: 'android' | 'web', { idUtilisateur }: Client = client) =>
    Appareil.update({ plateforme }, { where: { idUtilisateur } });
  const relier = ({ site }: Client, jeton = JETON) => site('put', '/v1/notifications/telephone', { jeton });

  it("reçoit les annonces tant que la session est ouverte, et ne sert qu'à un compte", async () => {
    expect(codeErreur(await relier(client).expect(409))).toBe('APPAREIL_INCOMPATIBLE');
    await poserAppareil('android');
    await poserAppareil('android', autre);
    await relier(client, 'jeton quelconque').expect(422);
    await relier(client).expect(204);
    await annoncer(client);
    expect(pushs).toEqual([
      {
        destinataire: JETON,
        objet: "Vérification d'identité refusée",
        texte: 'photo illisible. Vous pouvez renvoyer vos documents.',
        donnees: { code: 'identiteRefusee' },
      },
    ]);
    await relier(autre).expect(204);
    await annoncer(client);
    expect(pushs).toHaveLength(1);
    await autre.site('delete', '/v1/notifications/telephone').expect(204);
    await annoncer(autre);
    expect(pushs).toHaveLength(1);
  });

  it("est oublié quand l'application a été désinstallée", async () => {
    await relier(client).expect(204);
    refusPush = new RefusDefinitif(APPAREIL_INCONNU);
    await annoncer(client);
    expect(await Appareil.count({ where: { jetonPush: JETON } })).toBe(0);
    const suivi = await EnvoiMessage.findOne({ where: { canal: 'push' }, rejectOnEmpty: true });
    expect(suivi).toMatchObject({ statut: 'abandonne', derniereErreur: APPAREIL_INCONNU, contenuChiffre: null });
  });
});

describe("file d'envoi", () => {
  const panne = Object.assign(new Error('refus de client@exemple.test'), { code: 'ECONNECTION' });

  it('relance un échec, puis efface le texte une fois envoyé', async () => {
    api.courrier.panne = panne;
    await annoncer(client);
    const suivi = await dernierEnvoi();
    expect(suivi).toMatchObject({ statut: 'echoue', nombreTentatives: 1, derniereErreur: 'ECONNECTION' });
    expect(suivi.contenuChiffre?.toString('latin1')).not.toContain('exemple.test');
    const files = (email: object) => [
      { canal: 'email', enAttente: 0, echecs: 0, abandonnes: 0, ...email },
      { canal: 'push', enAttente: 0, echecs: 0, abandonnes: 0 },
    ];
    expect(await lireFiles()).toEqual(files({ echecs: 1 }));

    api.courrier.panne = undefined;
    await api.contexte.messagerie.relancer();
    expect(api.emails).toEqual([]);
    await avancer(suivi);
    await api.contexte.messagerie.relancer();
    await api.contexte.messagerie.relancer();
    expect(api.emails).toHaveLength(1);
    expect(api.emails[0]?.texte).toContain('photo illisible');
    expect(await dernierEnvoi()).toMatchObject({ statut: 'envoye', nombreTentatives: 2, contenuChiffre: null });
    expect(await lireFiles()).toEqual(files({}));
  });

  it("abandonne après le dernier essai ; l'équipe technique peut relancer", async () => {
    api.courrier.panne = panne;
    await annoncer(client);
    for (let essai = 2; essai <= 5; essai += 1) {
      await avancer(await dernierEnvoi());
      await api.contexte.messagerie.relancer();
      expect(await dernierEnvoi()).toMatchObject({ nombreTentatives: essai });
    }
    expect(await dernierEnvoi()).toMatchObject({ statut: 'abandonne', dateProchainEssai: null });
    expect((await lireFiles())[0]).toMatchObject({ echecs: 0, abandonnes: 1 });

    api.courrier.panne = undefined;
    const relancer = (membre: Membre, canal = 'email') => membre.site('post', `/v1/files-messages/${canal}/relance`);
    await relancer(marketing).expect(403);
    await relancer(admin, 'sms').expect(422);
    expect(conforme(schemaRelance, await lireCorps(relancer(admin).expect(200)))).toEqual({ nombre: 1 });
    await api.contexte.messagerie.relancer();
    expect(api.emails).toHaveLength(1);
    expect(await EvenementAudit.count({ where: { action: 'supervision.messagesRelances' } })).toBe(1);
  });

  it("n'envoie jamais un code arrivé trop tard", async () => {
    api.courrier.panne = panne;
    const code = { modele: 'codeVerification', destinataire: 'client@exemple.test', langue: 'fr' } as const;
    await api.contexte.messagerie.envoyer({ ...code, variables: { prenom: 'Roland', code: '482916', minutes: '10' } });
    const suivi = await dernierEnvoi();
    expect(suivi.statut).toBe('echoue');
    await suivi.update({ dateLimite: new Date(Date.now() - MINUTE_MS) });
    await avancer(suivi);
    api.courrier.panne = undefined;
    await api.contexte.messagerie.relancer();
    expect(api.emails).toEqual([]);
    expect(await dernierEnvoi()).toMatchObject({ statut: 'abandonne', contenuChiffre: null });
    expect(await api.contexte.messagerie.relancerEchecs('email')).toBe(0);
  });

  it('reprend un message resté en file, abandonne une adresse refusée et efface les vieux textes', async () => {
    await annoncer(client);
    api.courrier.panne = Object.assign(new Error('refus'), { code: 'EENVELOPE', responseCode: 550 });
    await annoncer(client);
    expect(await dernierEnvoi()).toMatchObject({ statut: 'abandonne', nombreTentatives: 1, contenuChiffre: null });

    api.courrier.panne = panne;
    await annoncer(client);
    const suivi = await dernierEnvoi();
    await suivi.update({ statut: 'enFile' });
    await avancer(suivi);
    api.courrier.panne = undefined;
    await api.contexte.messagerie.relancer();
    expect((await dernierEnvoi()).statut).toBe('envoye');

    const vieux = await EnvoiMessage.create({
      idModeleMessage: suivi.idModeleMessage,
      canal: 'email',
      destinationMasquee: 'c•••@exemple.test',
      contenuChiffre: Buffer.from('texte'),
      statut: 'abandonne',
    });
    await api.contexte.messagerie.relancer();
    expect((await vieux.reload()).contenuChiffre).not.toBeNull();
    await api.contexte.sequelize.query(
      `UPDATE envoisMessages SET dateModification = '2026-01-01' WHERE idEnvoiMessage = :id`,
      { replacements: { id: vieux.idEnvoiMessage } },
    );
    await api.contexte.messagerie.relancer();
    expect((await vieux.reload()).contenuChiffre).toBeNull();
  });
});
