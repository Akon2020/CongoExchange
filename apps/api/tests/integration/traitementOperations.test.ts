import {
  EtapeOperation,
  EvenementAudit,
  Operation as LigneOperation,
  Parametre,
  Utilisateur,
} from '../../src/db/models';
import { schemaOperation } from '../../src/modules/operations/operations.schema';
import {
  schemaEnvoi,
  schemaEnvois,
  schemaOrdre,
  schemaOrdres,
  schemaResumeEnvois,
  schemaResumeOrdres,
  schemaResumeRetraits,
  schemaRetrait,
  schemaRetraits,
} from '../../src/modules/operations/suivi.schema';
import { codeErreur, conforme, preparerApi, type Api } from './outils/base';
import { creerClient, type Client } from './outils/client';
import { creerEquipe, type Membre } from './outils/equipe';
import {
  ADRESSE_EXTERNE,
  ajouterCompte,
  attendu,
  crediter,
  creer,
  NUMERO,
  ouvrirOperations,
  registreSain,
  soldes,
  USDT,
} from './outils/operations';

const PNG = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.from('capture')]);

let api: Api;
let client: Client;
let marie: Client;
let admin: Membre;
let agent: Membre;
let collegue: Membre;
let finance: Membre;
let conformite: Membre;
let marketing: Membre;
let idCompteMobileMoney: string;
let numeroTransaction = 0;

/** Identifiants toujours différents : un paiement ne sert qu'une fois. */
const nouvelId = () => `MP${String((numeroTransaction += 1)).padStart(6, '0')}`;
const nouveauTxid = () => String((numeroTransaction += 1)).padStart(64, '0');

beforeAll(async () => {
  api = await preparerApi('traitement');
  await ouvrirOperations(api);
  client = await creerClient(api, 'client@exemple.test');
  marie = await creerClient(api, 'marie@exemple.test');
  await Utilisateur.update({ prenom: 'Marie', nom: 'Kavira', langue: 'en' }, { where: { idUtilisateur: marie.idUtilisateur } });
  await Utilisateur.update({ niveauVerification: 2 }, { where: { idUtilisateur: client.idUtilisateur } });
  await crediter(api, client, USDT, '10000');
  idCompteMobileMoney = await ajouterCompte(client);
  const equipe = await creerEquipe(api);
  admin = equipe.admin;
  agent = await equipe.inviter('grace@exemple.test', 'agentValidation', 'Grâce Mapendo');
  collegue = await equipe.inviter('didier@exemple.test', 'agentValidation');
  finance = await equipe.inviter('fiston@exemple.test', 'finance', 'Fiston Kasongo');
  conformite = await equipe.inviter('esther@exemple.test', 'supportConformite', 'Esther Safari');
  marketing = await equipe.inviter('awa@exemple.test', 'marketingContenu', 'Awa Diop');
  await Parametre.update({ valeur: false }, { where: { cle: 'retraits.codeConfirmation' } });
  api.contexte.configuration.invalider();
}, 180_000);
afterAll(async () => {
  try {
    expect(await api.contexte.registre.controler()).toEqual(registreSain);
  } finally {
    await api.fermer();
  }
});

const acheter = async (surcharge: object = {}, declaration: object = { idTransaction: nouvelId() }) => {
  const { reference } = await creer(client, 'achats', {
    symbole: 'USDT',
    montantFiat: '50',
    idCompteMobileMoney,
    attendu: attendu('52.5', '50'),
    ...surcharge,
  });
  await client.site('post', `/v1/operations/${reference}/paiement`, declaration).expect(200);
  return reference;
};
const vendre = async (surcharge: object = {}) =>
  (
    await creer(client, 'ventes', {
      symbole: 'USDT',
      montantCrypto: '10',
      idCompteMobileMoney,
      depuisPortefeuille: true,
      attendu: attendu('10', '9.7'),
      ...surcharge,
    })
  ).reference;
const retirer = async (montantCrypto = '30', recu = '29') =>
  (
    await creer(client, 'retraits', {
      symbole: 'USDT',
      montantCrypto,
      reseau: 'TRC20',
      adresse: ADRESSE_EXTERNE,
      attendu: attendu(montantCrypto, recu),
    })
  ).reference;
const envoyer = async () =>
  (
    await creer(client, 'envois', {
      symbole: 'USDT',
      montantCrypto: '500',
      email: 'marie@exemple.test',
      attendu: attendu('510', '500'),
    })
  ).reference;

const agir = (qui: Membre, chemin: string, corps: object = {}) => qui.site('post', `/v1/${chemin}`, corps);
const lireOrdre = async (reference: string, qui = agent) =>
  conforme(schemaOrdre, (await qui.site('get', `/v1/ordres/${reference}`).expect(200)).body);
const cocherTout = async (reference: string, qui = agent) => {
  const { controles } = await lireOrdre(reference, qui);
  const tous = Object.fromEntries(controles.map(({ code }) => [code, true]));
  await agir(qui, `ordres/${reference}/controles`, { controles: tous }).expect(200);
};
const soldeUsdt = async (qui = client) => (await soldes(api, qui)).USDT;
const actions = async (reference: string) => {
  const { idOperation } = await LigneOperation.findOne({ where: { reference }, rejectOnEmpty: true });
  const evenements = await EvenementAudit.findAll({
    where: { entite: 'operations', idEntite: idOperation },
    order: [['idEvenementAudit', 'ASC']],
  });
  return evenements.map(({ action }) => action);
};

describe('achat', () => {
  it('se valide quand tout est contrôlé, et crédite le client une seule fois', async () => {
    const avant = await soldeUsdt();
    const reference = await acheter();
    expect(await lireOrdre(reference)).toMatchObject({
      statut: 'paiementDeclare',
      numero: NUMERO,
      numeroMarchand: '+243990000210',
      viaPortefeuille: true,
      assigneA: null,
      controles: [
        { code: 'paiementRecu', libelle: 'Paiement reçu sur le compte marchand Airtel Money', estValide: false },
        { code: 'montantExact', libelle: 'Montant exact (52,50 USD)', estValide: false },
        { code: 'numeroIdentique', estValide: false },
      ],
    });

    const pris = await agir(agent, `ordres/${reference}/prise-en-charge`).expect(200);
    expect(conforme(schemaOrdre, pris.body)).toMatchObject({
      statut: 'enVerification',
      assigneA: { idMembre: agent.idMembre, nom: 'Grâce M.' },
    });
    await agir(agent, `ordres/${reference}/controles`, { controles: { paiementRecu: true, montantExact: true } }).expect(200);
    const incomplet = await agir(agent, `ordres/${reference}/validation`).expect(422);
    expect(incomplet.body).toMatchObject({
      erreur: { code: 'CONTROLES_INCOMPLETS', details: { controles: ['numeroIdentique'] } },
    });
    await agir(agent, `ordres/${reference}/controles`, { controles: { adresseValide: true } }).expect(422);
    await agir(agent, `ordres/${reference}/controles`, { controles: { numeroIdentique: true } }).expect(200);

    const [premiere, seconde] = await Promise.all([
      agir(agent, `ordres/${reference}/validation`),
      agir(agent, `ordres/${reference}/validation`),
    ]);
    expect([premiere.status, seconde.status].sort()).toEqual([200, 409]);
    expect(Number((await soldeUsdt())?.[0]) - Number(avant?.[0])).toBe(50);
    const { objet } = await api.dernierEmail('client@exemple.test');
    expect(objet).toContain('50,00 USDT');
    expect(await actions(reference)).toEqual(['ordre.prisEnCharge', 'ordre.controles', 'ordre.controles', 'ordre.valide']);
    const suivi = await client.site('get', `/v1/operations/${reference}`).expect(200);
    expect(conforme(schemaOperation, suivi.body).etapes.map(({ statut }) => statut)).toEqual([
      'initie',
      'enAttentePaiement',
      'paiementDeclare',
      'enVerification',
      'termine',
    ]);
  });

  it("refuse un paiement qui a déjà servi, mais pas s'il est seulement déclaré ailleurs", async () => {
    const idTransaction = nouvelId();
    const premier = await acheter({}, { idTransaction });
    const second = await acheter({}, { idTransaction });
    expect((await lireOrdre(premier)).doublons).toEqual([second]);
    await cocherTout(premier);
    await cocherTout(second, collegue);
    // Les deux validations partent ensemble : une seule peut utiliser le paiement.
    const reponses = await Promise.all([
      agir(agent, `ordres/${premier}/validation`),
      agir(collegue, `ordres/${second}/validation`),
    ]);
    expect(reponses.map(({ status }) => status).sort()).toEqual([200, 409]);
    const refus = reponses.find(({ status }) => status === 409);
    expect(refus?.body).toMatchObject({ erreur: { code: 'PAIEMENT_DEJA_UTILISE', details: { champ: 'idTransaction' } } });
    const perdant = refus === reponses[0] ? premier : second;
    const responsable = perdant === premier ? agent : collegue;
    await agir(responsable, `ordres/${perdant}/validation`, { idTransaction: nouvelId() }).expect(200);
  });

  it("demande les identifiants qui manquent pour un envoi vers une adresse externe", async () => {
    const reference = await acheter({ adresseReception: ADRESSE_EXTERNE, reseau: 'TRC20' }, {});
    await cocherTout(reference);
    const valider = (corps: object) => agir(agent, `ordres/${reference}/validation`, corps);
    expect(codeErreur(await valider({}).expect(422))).toBe('VALIDATION_ECHOUEE');
    expect(codeErreur(await valider({ idTransaction: nouvelId() }).expect(422))).toBe('VALIDATION_ECHOUEE');
    const avant = await soldeUsdt();
    const txid = nouveauTxid();
    expect((await valider({ idTransaction: nouvelId(), txid }).expect(200)).body).toMatchObject({ statut: 'termine', txid });
    expect(await soldeUsdt()).toEqual(avant);
  });

  it("n'a qu'un responsable, sauf reprise explicite", async () => {
    const reference = await acheter();
    await agir(agent, `ordres/${reference}/prise-en-charge`).expect(200);
    const refus = await agir(collegue, `ordres/${reference}/controles`, { controles: { paiementRecu: true } }).expect(409);
    expect(codeErreur(refus)).toBe('ORDRE_ASSIGNE');
    const reprise = await agir(collegue, `ordres/${reference}/prise-en-charge`, { reprendre: true }).expect(200);
    expect(reprise.body).toMatchObject({ assigneA: { idMembre: collegue.idMembre } });
    await agir(collegue, `ordres/${reference}/rejet`, { motif: 'paiementNonRecu' }).expect(200);
  });

  it('demande une précision, puis se rejette avec un motif envoyé au client', async () => {
    const reference = await acheter();
    const message = 'Envoyez une capture plus nette.';
    await agir(agent, `ordres/${reference}/precision`, { message }).expect(200);
    expect((await api.dernierEmail('client@exemple.test')).texte).toContain(message);
    const suivi = await client.site('get', `/v1/operations/${reference}`).expect(200);
    expect(conforme(schemaOperation, suivi.body).etapes.at(-1)).toMatchObject({ auteur: 'membre', commentaire: message });

    await agir(agent, `ordres/${reference}/rejet`, { motif: 'autre' }).expect(422);
    const rejet = { motif: 'montantDifferent', message: 'Nous avons reçu 50,00 USD.' };
    expect((await agir(agent, `ordres/${reference}/rejet`, rejet).expect(200)).body).toMatchObject({
      statut: 'echoue',
      motifEchec: 'Montant différent du montant attendu. Nous avons reçu 50,00 USD.',
    });
    expect((await api.dernierEmail('client@exemple.test')).texte).toContain('Montant différent du montant attendu');
    await agir(agent, `ordres/${reference}/rejet`, rejet).expect(409);
  });

  it('montre la preuve à qui peut valider, et garde une trace', async () => {
    const reference = await acheter();
    expect(codeErreur(await agent.site('get', `/v1/ordres/${reference}/preuve`).expect(404))).toBe('RESSOURCE_INTROUVABLE');
    await client.site('post', `/v1/operations/${reference}/preuve`).set('Content-Type', 'image/png').send(PNG).expect(200);
    const image = await agent.site('get', `/v1/ordres/${reference}/preuve`).expect(200);
    expect(image.headers['content-type']).toBe('image/png');
    expect(image.body).toEqual(PNG);
    await finance.site('get', `/v1/ordres/${reference}/preuve`).expect(403);
    expect(await actions(reference)).toEqual(['ordre.preuveConsultee']);
    // Une preuve d'achat vient du client, jamais de l'équipe.
    await agent.site('post', `/v1/ordres/${reference}/preuve`).set('Content-Type', 'image/png').send(PNG).expect(409);
  });
});

describe('vente', () => {
  it('sort les cryptos du portefeuille une fois le client payé', async () => {
    const [disponible, bloque] = (await soldeUsdt()) ?? [];
    const reference = await vendre();
    await cocherTout(reference);
    const valider = (corps: object = {}) => agir(agent, `ordres/${reference}/validation`, corps);
    expect(codeErreur(await valider().expect(422))).toBe('VALIDATION_ECHOUEE');
    await agent.site('post', `/v1/ordres/${reference}/preuve`).set('Content-Type', 'image/png').send(PNG).expect(200);
    const idTransaction = nouvelId();
    expect((await valider({ idTransaction }).expect(200)).body).toMatchObject({
      statut: 'termine',
      idTransaction,
      preuvePresente: true,
    });
    const apres = (await soldeUsdt()) ?? [];
    expect(Number(disponible) - Number(apres[0])).toBe(10);
    expect(apres[1]).toBe(bloque);
    expect((await api.dernierEmail('client@exemple.test')).texte).toContain('9,70 USD');
  });

  it('contrôle la réception des cryptos envoyées par le client', async () => {
    const reference = await vendre({ depuisPortefeuille: false, reseau: 'TRC20' });
    const txid = nouveauTxid();
    await client.site('post', `/v1/operations/${reference}/paiement`, { txid }).expect(200);
    const { controles, cryptosRecues, confirmationsRequises } = await lireOrdre(reference);
    expect(controles.map(({ libelle }) => libelle)).toEqual([
      "10,00 USDT reçus sur l'adresse de la vente",
      '19 confirmations sur le réseau Tron (TRC20)',
      'Nom du compte Mobile Money identique au profil',
      'Paiement Mobile Money effectué',
    ]);
    expect([cryptosRecues, confirmationsRequises]).toEqual([false, 19]);
    await cocherTout(reference);
    expect(await lireOrdre(reference)).toMatchObject({ cryptosRecues: true, confirmations: 19 });
    await agir(agent, `ordres/${reference}/validation`, { idTransaction: nouvelId() }).expect(200);

    const copie = await vendre({ depuisPortefeuille: false, reseau: 'TRC20' });
    await client.site('post', `/v1/operations/${copie}/paiement`, { txid }).expect(200);
    await cocherTout(copie);
    const refus = await agir(agent, `ordres/${copie}/validation`, { idTransaction: nouvelId() }).expect(409);
    expect(refus.body).toMatchObject({ erreur: { code: 'PAIEMENT_DEJA_UTILISE', details: { champ: 'txid', reference } } });
  });

  it('rend les cryptos bloquées quand elle est rejetée', async () => {
    const avant = await soldeUsdt();
    const reference = await vendre();
    expect(await soldeUsdt()).not.toEqual(avant);
    await agir(agent, `ordres/${reference}/rejet`, { motif: 'nomDifferent' }).expect(200);
    expect(await soldeUsdt()).toEqual(avant);
  });
});

describe('retrait', () => {
  const lire = async (reference: string) =>
    conforme(schemaRetrait, (await finance.site('get', `/v1/retraits/${reference}`).expect(200)).body);

  it('exige deux personnes différentes, dans l\'ordre', async () => {
    const [, bloque] = (await soldeUsdt()) ?? [];
    const reference = await retirer();
    const valider = (qui: Membre) => agir(qui, `retraits/${reference}/validation`);
    expect(codeErreur(await valider(finance).expect(403))).toBe('PERMISSION_REFUSEE');
    expect((await valider(admin).expect(200)).body).toMatchObject({
      statut: 'enVerification',
      validations: [{ idMembre: admin.idMembre, nom: 'Jonas K.' }],
    });
    // Le Super administrateur a toutes les permissions, mais il reste une seule personne.
    expect(codeErreur(await valider(admin).expect(409))).toBe('SECONDE_PERSONNE_REQUISE');
    expect(codeErreur(await valider(agent).expect(403))).toBe('PERMISSION_REFUSEE');
    await agir(finance, `retraits/${reference}/diffusion`, { txid: nouveauTxid() }).expect(409);
    expect((await valider(finance).expect(200)).body).toMatchObject({ statut: 'enTraitement' });

    await agir(agent, `retraits/${reference}/diffusion`, { txid: nouveauTxid() }).expect(403);
    const txid = nouveauTxid();
    expect((await agir(finance, `retraits/${reference}/diffusion`, { txid }).expect(200)).body).toMatchObject({
      statut: 'termine',
      txid,
      montantEnvoye: '29',
    });
    expect((await soldeUsdt())?.[1]).toBe(bloque);
    expect((await api.dernierEmail('client@exemple.test')).texte).toContain(`29,00 USDT ont été envoyés vers l'adresse ${ADRESSE_EXTERNE}`);
    expect(await actions(reference)).toEqual([
      'retrait.premiereValidation',
      'retrait.secondeValidation',
      'retrait.envoye',
    ]);

    const autre = await retirer();
    await agir(agent, `retraits/${autre}/validation`).expect(200);
    await agir(finance, `retraits/${autre}/validation`).expect(200);
    expect(codeErreur(await agir(finance, `retraits/${autre}/diffusion`, { txid }).expect(409))).toBe('PAIEMENT_DEJA_UTILISE');
    // Après les deux validations, seule la seconde signature peut encore refuser.
    await agir(agent, `retraits/${autre}/rejet`, { motif: 'adresseRefusee' }).expect(403);
    await agir(finance, `retraits/${autre}/rejet`, { motif: 'adresseRefusee' }).expect(200);
    expect(await lire(autre)).toMatchObject({ statut: 'echoue', motifEchec: 'Adresse refusée' });
    expect((await soldeUsdt())?.[1]).toBe(bloque);
  });

  it('ne donne pas deux premières validations à deux clics simultanés', async () => {
    const reference = await retirer();
    const reponses = await Promise.all([
      agir(admin, `retraits/${reference}/validation`),
      agir(admin, `retraits/${reference}/validation`),
    ]);
    expect(reponses.map(({ status }) => status).sort()).toEqual([200, 409]);
    expect((await lire(reference)).validations).toHaveLength(1);
    await agir(agent, `retraits/${reference}/rejet`, { motif: 'autre', message: 'Essai' }).expect(200);
  });

  it('réserve la seconde validation au Super administrateur au-dessus du seuil', async () => {
    const reference = await retirer('1000.01', '990.0099');
    expect((await agir(agent, `retraits/${reference}/validation`).expect(200)).body).toMatchObject({ exigeSuperAdmin: true });
    expect(codeErreur(await agir(finance, `retraits/${reference}/validation`).expect(403))).toBe('PERMISSION_REFUSEE');
    await agir(admin, `retraits/${reference}/validation`).expect(200);
  });
});

describe('envoi bloqué', () => {
  it('arrive chez le destinataire après le déblocage', async () => {
    const reference = await envoyer();
    await agir(agent, `envois/${reference}/deblocage`).expect(403);
    const reponse = await agir(conformite, `envois/${reference}/deblocage`).expect(200);
    expect(conforme(schemaEnvoi, reponse.body)).toMatchObject({
      statut: 'termine',
      estBloque: false,
      destinataire: { prenom: 'Marie', nom: 'Kavira' },
    });
    expect(await soldeUsdt(marie)).toEqual(['500', '0']);
    expect((await api.dernierEmail('marie@exemple.test')).objet).toBe('You received 500.00 USDT');
    await agir(conformite, `envois/${reference}/deblocage`).expect(409);
    expect(await actions(reference)).toEqual(['envoi.debloque']);
  });

  it("retourne à l'expéditeur, frais compris, quand il est refusé ou que le destinataire est suspendu", async () => {
    const avant = await soldeUsdt();
    const reference = await envoyer();
    const suspendre = (statut: 'actif' | 'suspendu') =>
      Utilisateur.update({ statut }, { where: { idUtilisateur: marie.idUtilisateur } });
    await suspendre('suspendu');
    expect(codeErreur(await agir(conformite, `envois/${reference}/deblocage`).expect(409))).toBe('DESTINATAIRE_INACTIF');
    await suspendre('actif');
    await agir(conformite, `envois/${reference}/refus`, { motif: 'autre', message: 'Origine à préciser' }).expect(200);
    expect(await soldeUsdt()).toEqual(avant);
    expect(await soldeUsdt(marie)).toEqual(['500', '0']);
  });
});

describe('files et chiffres', () => {
  const lister = async (requete: string, qui = agent) =>
    conforme(schemaOrdres, (await qui.site('get', `/v1/ordres?${requete}`).expect(200)).body);

  it('filtre les ordres par vue, type, opérateur et recherche', async () => {
    const idTransaction = nouvelId();
    const reference = await acheter({}, { idTransaction });
    const references = async (requete: string, qui = agent) => (await lister(requete, qui)).donnees.map((o) => o.reference);
    expect(await references('limite=100')).toContain(reference);
    expect(await references('vue=aMoi&limite=100')).not.toContain(reference);
    expect(await references('vue=enRetard&limite=100')).not.toContain(reference);
    await EtapeOperation.sequelize?.query(
      `UPDATE etapesOperations SET dateCreation = dateCreation - INTERVAL 31 MINUTE
       WHERE idOperation = (SELECT idOperation FROM operations WHERE reference = :reference)`,
      { replacements: { reference } },
    );
    expect(await references('vue=enRetard')).toEqual([reference]);
    expect(await references(`recherche=${idTransaction}`)).toEqual([reference]);
    expect(await references(`recherche=${reference}&type=achat&operateur=airtel`)).toEqual([reference]);
    expect(await references(`recherche=${reference}&type=vente`)).toEqual([]);
    expect(await references(`recherche=${reference}&operateur=orange`)).toEqual([]);
    expect(await references('recherche=%25%25')).toEqual([]);

    await agir(agent, `ordres/${reference}/prise-en-charge`).expect(200);
    expect(await references('vue=aMoi&limite=100')).toContain(reference);
    expect(await references('vue=aMoi&limite=100', collegue)).not.toContain(reference);

    const premiere = await lister('vue=tous&limite=2');
    expect(premiere.donnees).toHaveLength(2);
    const seconde = await lister(`vue=tous&limite=2&curseur=${premiere.curseurSuivant}`);
    expect(seconde.donnees.map((o) => o.reference)).not.toContain(premiere.donnees[1]?.reference);
  });

  it('compte ce qui attend et ce qui a été traité', async () => {
    const resume = conforme(schemaResumeOrdres, (await agent.site('get', '/v1/ordres/resume').expect(200)).body);
    const traites = await lister('vue=traites&limite=100');
    expect(resume).toMatchObject({
      aTraiter: (await lister('limite=100')).donnees.length,
      enRetard: 1,
      traites: traites.donnees.length,
      delaiMoyenMinutes: 0,
      delaiMoyenVeilleMinutes: null,
      delaiCibleMinutes: 30,
    });
    const demain = new Date(Date.now() + 86_400_000).toISOString();
    const autre = await agent.site('get', `/v1/ordres/resume?debutJour=${demain}`).expect(200);
    expect(conforme(schemaResumeOrdres, autre.body)).toMatchObject({ traites: 0 });

    const retraits = await finance.site('get', '/v1/retraits/resume').expect(200);
    expect(conforme(schemaResumeRetraits, retraits.body)).toEqual({ aApprouver: 0, aEnvoyer: 1, seuilSuperAdmin: '1000' });
    const aEnvoyer = await finance.site('get', '/v1/retraits?vue=aEnvoyer').expect(200);
    expect(conforme(schemaRetraits, aEnvoyer.body).donnees).toMatchObject([{ montantCrypto: '1000.01', valeurUsd: '1000.01' }]);

    const reference = await envoyer();
    const bloques = await conformite.site('get', '/v1/envois?vue=bloques').expect(200);
    expect(conforme(schemaEnvois, bloques.body).donnees).toMatchObject([{ reference, estBloque: true }]);
    const envois = await conformite.site('get', '/v1/envois/resume').expect(200);
    expect(conforme(schemaResumeEnvois, envois.body)).toEqual({
      nombre: 1,
      volumeUsd: '500',
      fraisUsd: '10',
      bloques: 1,
      seuilControle: '300',
    });
  });

  it('ne montre le numéro complet qu\'à qui peut valider', async () => {
    const reference = await acheter();
    expect((await lireOrdre(reference, finance)).numero).toBeNull();
    expect((await lireOrdre(reference, finance)).numeroMasque).toBe('+243 •••• 412');
    await agir(finance, `ordres/${reference}/prise-en-charge`).expect(403);
  });

  it.each(['ordres', 'ordres/resume', 'retraits', 'retraits/resume', 'envois', 'envois/resume'])(
    'refuse /v1/%s sans permission',
    async (chemin) => {
      expect(codeErreur(await marketing.site('get', `/v1/${chemin}`).expect(403))).toBe('PERMISSION_REFUSEE');
      await client.site('get', `/v1/${chemin}`).expect(401);
    },
  );
});

it('ne croise pas les familles : une vente ne se lit pas comme un retrait', async () => {
  const reference = await vendre();
  await finance.site('get', `/v1/retraits/${reference}`).expect(404);
  await agir(finance, `retraits/${reference}/validation`).expect(404);
  await conformite.site('get', `/v1/envois/${reference}`).expect(404);
});
