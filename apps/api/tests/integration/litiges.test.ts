import type { Response } from 'superagent';
import {
  EvenementAudit,
  Litige,
  Notification,
  Remboursement,
  TransactionRegistre,
  Utilisateur,
} from '../../src/db/models';
import {
  schemaAjustement,
  schemaAjustements,
  schemaLitige,
  schemaLitiges,
  schemaResumeLitiges,
} from '../../src/modules/litiges/litiges.schema';
import { codeErreur, conforme, lireCorps, preparerApi, type Api } from './outils/base';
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
  TXID,
  USDT,
} from './outils/operations';

const PNG = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.from('capture')]);
const CONTROLES = { paiementAuReleve: true, livraisonVerifiee: true, titulaireVerifie: true };
const MESSAGE = 'Votre second paiement vous est rendu.';

let api: Api;
let client: Client;
let autre: Client;
let admin: Membre;
let esther: Membre;
let didier: Membre;
let finance: Membre;
let auditeur: Membre;
let marketing: Membre;
let idCompteMobileMoney: string;
let compteAutre: string;
let operation: string;

beforeAll(async () => {
  api = await preparerApi('litiges');
  await ouvrirOperations(api);
  client = await creerClient(api, 'client@exemple.test');
  autre = await creerClient(api, 'autre@exemple.test');
  await Utilisateur.update({ prenom: 'Aline', nom: 'Mukendi' }, { where: { idUtilisateur: client.idUtilisateur } });
  idCompteMobileMoney = await ajouterCompte(client);
  compteAutre = await ajouterCompte(autre, '+243970000999');
  ({ reference: operation } = await creer(client, 'achats', {
    symbole: 'USDT',
    montantFiat: '50',
    idCompteMobileMoney,
    attendu: attendu('52.5', '50'),
  }));
  const equipe = await creerEquipe(api);
  ({ admin } = equipe);
  esther = await equipe.inviter('esther@exemple.test', 'supportConformite', 'Esther Safari');
  didier = await equipe.inviter('didier@exemple.test', 'supportConformite');
  finance = await equipe.inviter('grace@exemple.test', 'finance', 'Grace Ilunga');
  auditeur = await equipe.inviter('olga@exemple.test', 'auditeur', 'Olga Mbuyi');
  marketing = await equipe.inviter('awa@exemple.test', 'marketingContenu', 'Awa Diop');
}, 180_000);
afterAll(() => api.fermer());
beforeEach(() => {
  api.emails.length = 0;
});

const NOUVEAU = { motif: 'paiementDouble', description: "J'ai payé deux fois.", origine: 'client' };
const ouvrir = async (surcharge: object = {}) => {
  const corps = { ...NOUVEAU, operation, montantEnJeu: '52.5', uniteMontant: 'USD', ...surcharge };
  return conforme(schemaLitige, await lireCorps(esther.site('post', '/v1/litiges', corps).expect(201)));
};
const lire = async ({ site }: Membre, reference: string) =>
  conforme(schemaLitige, await lireCorps(site('get', `/v1/litiges/${reference}`).expect(200)));
const agir = ({ site }: Membre, reference: string, action: string, corps: object = {}) =>
  site('post', `/v1/litiges/${reference}/${action}`, corps);
const proposition = (surcharge: object = {}) => ({
  montant: '52.5',
  idCompteMobileMoney,
  message: MESSAGE,
  ...surcharge,
});
const lister = async ({ site }: Membre, requete = '') =>
  conforme(schemaLitiges, await lireCorps(site('get', `/v1/litiges${requete}`).expect(200)));

/** Litige vérifié, avec un remboursement proposé par le support. */
const proposer = async (surcharge: object = {}) => {
  const { reference } = await ouvrir();
  await agir(esther, reference, 'controles', { controles: CONTROLES }).expect(200);
  await agir(esther, reference, 'remboursement', proposition(surcharge)).expect(200);
  return reference;
};
const resumer = async () => {
  const debutMois = new Date(Date.now() - 24 * 3_600_000).toISOString();
  const corps = await lireCorps(finance.site('get', `/v1/litiges/resume?debutMois=${debutMois}`).expect(200));
  return conforme(schemaResumeLitiges, corps);
};

describe('analyse', () => {
  it("ouvre un litige à partir d'une opération, avec ses preuves", async () => {
    const litige = await ouvrir();
    expect(litige).toMatchObject({
      statut: 'aAnalyser',
      client: { nom: 'Aline Mukendi' },
      operation: { reference: operation, type: 'achat' },
      montantEnJeu: '52.5',
      membre: null,
      remboursement: null,
    });
    expect(litige.reference).toMatch(/^L-\d{4,}$/);
    expect(litige.comptes).toHaveLength(1);
    expect(litige.comptes[0]?.numero).not.toBe(NUMERO);

    const { reference } = litige;
    const envoi = esther
      .site('post', `/v1/litiges/${reference}/pieces?description=Paiement%201`)
      .set('Content-Type', 'image/png')
      .send(PNG)
      .expect(200);
    const { pieces, membre } = conforme(schemaLitige, await lireCorps(envoi));
    expect(pieces).toMatchObject([{ description: 'Paiement 1' }]);
    expect(membre?.nom).toBe('Esther Safari');
    const chemin = `/v1/litiges/${reference}/pieces/${pieces[0]?.idPieceLitige}`;
    const image: Response = await auditeur.site('get', chemin).expect(200);
    expect(Buffer.from(image.body as Buffer).equals(PNG)).toBe(true);
    expect(await EvenementAudit.count({ where: { action: 'litige.pieceConsultee' } })).toBe(1);
    const { reference: voisin } = await ouvrir();
    await esther.site('get', `/v1/litiges/${voisin}/pieces/${pieces[0]?.idPieceLitige}`).expect(404);
  });

  it('refuse une saisie incohérente', async () => {
    const essais = [
      { operation: 'CE-00000' },
      { idUtilisateur: autre.idUtilisateur },
      { uniteMontant: undefined },
      { montantEnJeu: '0' },
      { origine: 'rapprochement' },
    ];
    for (const essai of essais) {
      const corps = { ...NOUVEAU, operation, montantEnJeu: '52.5', uniteMontant: 'USD', ...essai };
      expect(codeErreur(await esther.site('post', '/v1/litiges', corps).expect(422))).toBe('VALIDATION_ECHOUEE');
    }
  });

  it('applique les permissions de chaque rôle', async () => {
    const { reference } = await ouvrir();
    await marketing.site('get', '/v1/litiges').expect(403);
    await lire(auditeur, reference);
    await lire(finance, reference);
    for (const membre of [auditeur, finance]) await agir(membre, reference, 'refus', { message: MESSAGE }).expect(403);
    for (const action of ['validation', 'refus', 'execution']) {
      await agir(esther, reference, `remboursement/${action}`).expect(403);
    }
  });

  it('confie un litige à un seul membre, sauf reprise', async () => {
    const { reference } = await ouvrir();
    await agir(esther, reference, 'prise-en-charge').expect(200);
    expect(codeErreur(await agir(didier, reference, 'prise-en-charge').expect(409))).toBe('LITIGE_DEJA_PRIS');
    await agir(didier, reference, 'prise-en-charge', { reprendre: true }).expect(200);
    const references = ({ donnees }: Awaited<ReturnType<typeof lister>>) => donnees.map((litige) => litige.reference);
    expect(references(await lister(didier, '?vue=aMoi'))).toEqual([reference]);
    expect(references(await lister(esther, '?vue=aMoi'))).not.toContain(reference);
    expect(references(await lister(esther, `?recherche=${reference}`))).toEqual([reference]);
    expect(references(await lister(esther, '?recherche=Aline%20Muk'))).toContain(reference);
    expect(references(await lister(esther, '?recherche=%25%25'))).toEqual([]);
  });

  it('rattache un paiement inconnu, interroge le client, puis conclut', async () => {
    const { reference, client: inconnu } = await ouvrir({ motif: 'paiementNonRattache', operation: undefined });
    expect(inconnu).toBeNull();
    expect(codeErreur(await agir(esther, reference, 'precision', { message: MESSAGE }).expect(409))).toBe(
      'CLIENT_NON_RATTACHE',
    );
    await agir(esther, reference, 'rattachement', { operation, idUtilisateur: client.idUtilisateur }).expect(422);
    await agir(esther, reference, 'rattachement', { idUtilisateur: client.idUtilisateur }).expect(200);
    await agir(esther, reference, 'precision', { message: 'Quel est le numéro payeur ?' }).expect(200);
    expect((await lire(esther, reference)).statut).toBe('enAttenteClient');
    expect((await api.dernierEmail('client@exemple.test')).texte).toContain('Quel est le numéro payeur ?');
    await agir(esther, reference, 'reprise').expect(200);
    await agir(esther, reference, 'reprise').expect(409);
    await agir(esther, reference, 'refus', { message: 'Ce paiement ne vient pas de vous.' }).expect(200);
    const clos = await lire(esther, reference);
    expect(clos).toMatchObject({ statut: 'refuse', decision: 'Ce paiement ne vient pas de vous.' });
    expect(clos.dateCloture).not.toBeNull();
    for (const action of ['cloture', 'refus']) await agir(esther, reference, action, { message: MESSAGE }).expect(409);
    expect((await lister(esther, '?vue=clos')).donnees.map((litige) => litige.reference)).toContain(reference);
  });
});

describe('remboursement', () => {
  it("n'est exécuté qu'après la validation de Finance, et une seule fois", async () => {
    const reference = await proposer();
    const execution = { idTransaction: 'MPREMB0001' };
    expect(codeErreur(await agir(finance, reference, 'remboursement/execution', execution).expect(409))).toBe(
      'STATUT_INCOMPATIBLE',
    );
    expect((await lire(finance, reference)).remboursement?.compte?.numero).not.toBe(NUMERO);
    await agir(finance, reference, 'remboursement/validation').expect(200);
    await agir(finance, reference, 'remboursement/validation').expect(409);
    // Le numéro complet sert à payer : il n'est montré qu'à Finance, une fois la validation donnée.
    expect((await lire(finance, reference)).remboursement?.compte?.numero).toBe(NUMERO);
    expect((await lire(esther, reference)).remboursement?.compte?.numero).not.toBe(NUMERO);
    expect((await resumer()).aRembourser).toContainEqual({ unite: 'USD', montant: '52.5' });

    await agir(finance, reference, 'remboursement/execution', { txid: TXID }).expect(422);
    const reponses = await Promise.all(
      [1, 2].map(() => agir(finance, reference, 'remboursement/execution', execution)),
    );
    expect(reponses.map(({ status }) => status).sort()).toEqual([200, 409]);
    expect(await lire(esther, reference)).toMatchObject({
      statut: 'rembourse',
      decision: MESSAGE,
      remboursement: {
        statut: 'execute',
        proposePar: { nom: 'Esther Safari' },
        validePar: { nom: 'Grace Ilunga' },
        idTransactionExterne: 'MPREMB0001',
      },
    });
    const { idLitige } = await Litige.findOne({ where: { reference }, rejectOnEmpty: true });
    const { idRemboursement } = await Remboursement.findOne({ where: { idLitige }, rejectOnEmpty: true });
    expect(await TransactionRegistre.count({ where: { idRemboursement } })).toBe(1);
    expect(await api.contexte.registre.controler()).toEqual(registreSain);
    const email = await api.dernierEmail('client@exemple.test');
    expect(email.texte).toContain('52,50 USD');
    expect(email.texte).toContain(MESSAGE);
    expect(await Notification.count({ where: { code: 'remboursementEffectue' } })).toBe(1);
    expect(await resumer()).toMatchObject({ rembourses: { nombre: 1, montants: [{ unite: 'USD', montant: '52.5' }] } });

    // Le même paiement ne rembourse pas un second litige.
    const second = await proposer();
    await agir(finance, second, 'remboursement/validation').expect(200);
    expect(codeErreur(await agir(finance, second, 'remboursement/execution', execution).expect(409))).toBe(
      'PAIEMENT_DEJA_UTILISE',
    );
  });

  it('exige les vérifications, le compte du client et un montant juste', async () => {
    const { reference } = await ouvrir();
    await agir(esther, reference, 'controles', { controles: { paiementAuReleve: true } }).expect(200);
    const incomplet = await agir(esther, reference, 'remboursement', proposition()).expect(422);
    expect(codeErreur(incomplet)).toBe('CONTROLES_INCOMPLETS');
    await agir(esther, reference, 'controles', { controles: CONTROLES }).expect(200);
    const refus = [
      { idCompteMobileMoney: compteAutre },
      { montant: '52.51' },
      { montant: '10.005' },
      { montant: '0' },
      { idCompteMobileMoney: undefined },
      { crypto: { symbole: 'USDT', reseau: 'TRC20', adresse: ADRESSE_EXTERNE } },
    ];
    for (const essai of refus) await agir(esther, reference, 'remboursement', proposition(essai)).expect(422);
    expect(await Remboursement.count({ where: { statut: 'propose' } })).toBe(0);
  });

  it('interdit à celui qui propose de valider', async () => {
    const { reference } = await ouvrir();
    await agir(admin, reference, 'controles', { controles: CONTROLES }).expect(200);
    await agir(admin, reference, 'remboursement', proposition()).expect(200);
    for (const [action, corps] of [
      ['validation', {}],
      ['refus', { motif: 'Erreur' }],
    ] as const) {
      const refus = await agir(admin, reference, `remboursement/${action}`, corps).expect(409);
      expect(codeErreur(refus)).toBe('SECONDE_PERSONNE_REQUISE');
    }
  });

  it("renvoie le litige à l'analyse quand Finance refuse", async () => {
    const reference = await proposer();
    await agir(finance, reference, 'remboursement/refus', { motif: 'Montant à revoir' }).expect(200);
    expect(await lire(esther, reference)).toMatchObject({
      statut: 'aAnalyser',
      remboursement: { statut: 'refuse', motifRefus: 'Montant à revoir' },
    });
    await agir(esther, reference, 'remboursement', proposition({ montant: '50' })).expect(200);
    expect((await lire(esther, reference)).remboursement).toMatchObject({ statut: 'propose', montant: '50' });
  });

  it('rembourse aussi en crypto', async () => {
    const crypto = { symbole: 'USDT', reseau: 'TRC20', adresse: ADRESSE_EXTERNE };
    const reference = await proposer({ idCompteMobileMoney: undefined, montant: '40', crypto });
    await agir(finance, reference, 'remboursement/validation').expect(200);
    await agir(finance, reference, 'remboursement/execution', { idTransaction: 'MPREMB0009' }).expect(422);
    await agir(finance, reference, 'remboursement/execution', { txid: TXID }).expect(200);
    expect((await lire(finance, reference)).remboursement).toMatchObject({
      unite: 'USDT',
      adresse: ADRESSE_EXTERNE,
      reseau: 'TRC20',
      idTransactionExterne: TXID,
    });
    expect(await api.contexte.registre.controler()).toEqual(registreSain);
  });
});

describe('ajustement de solde', () => {
  const demande = (surcharge: object = {}) => ({
    idUtilisateur: autre.idUtilisateur,
    symbole: 'USDT',
    sens: 'credit',
    montant: '2.5',
    motif: 'gesteCommercial',
    referenceLiee: 'L-0230',
    ...surcharge,
  });
  const demander = async (membre: Membre, surcharge: object = {}) =>
    conforme(schemaAjustement, await lireCorps(membre.site('post', '/v1/ajustements', demande(surcharge)).expect(201)))
      .idAjustementSolde;
  const decider = ({ site }: Membre, id: string, decision: string, corps: object = {}) =>
    site('post', `/v1/ajustements/${id}/${decision}`, corps);

  it("ne change le solde qu'après l'accord d'une autre personne", async () => {
    await crediter(api, autre, USDT, '12.4');
    const id = await demander(esther);
    expect(await soldes(api, autre)).toEqual({ USDT: ['12.4', '0'] });
    await decider(didier, id, 'approbation').expect(403);
    await decider(finance, id, 'approbation').expect(200);
    expect(await soldes(api, autre)).toEqual({ USDT: ['14.9', '0'] });
    expect(codeErreur(await decider(finance, id, 'approbation').expect(409))).toBe('STATUT_INCOMPATIBLE');
    expect((await api.dernierEmail('autre@exemple.test')).texte).toContain('2,50 USDT');
    expect(await TransactionRegistre.count({ where: { idAjustementSolde: id } })).toBe(1);
    expect(await api.contexte.registre.controler()).toEqual(registreSain);

    const propre = await demander(admin);
    expect(codeErreur(await decider(admin, propre, 'approbation').expect(409))).toBe('SECONDE_PERSONNE_REQUISE');
    await decider(finance, propre, 'refus', { motif: 'Sans justification' }).expect(200);
    expect(await soldes(api, autre)).toEqual({ USDT: ['14.9', '0'] });
  });

  it('ne rend jamais un solde négatif', async () => {
    const id = await demander(esther, { sens: 'debit', montant: '1000' });
    expect(codeErreur(await decider(finance, id, 'approbation').expect(409))).toBe('SOLDE_INSUFFISANT');
    const requete = `/v1/ajustements?statut=enAttente&idUtilisateur=${autre.idUtilisateur}`;
    const { donnees } = conforme(schemaAjustements, await lireCorps(auditeur.site('get', requete).expect(200)));
    expect(donnees).toMatchObject([{ idAjustementSolde: id, statut: 'enAttente', approbateur: null }]);
  });

  it('refuse une demande incomplète ou sans permission', async () => {
    await marketing.site('post', '/v1/ajustements', demande()).expect(403);
    await finance.site('post', '/v1/ajustements', demande()).expect(403);
    for (const essai of [
      { motif: 'autre' },
      { montant: '0.0000001' },
      { symbole: 'ABC' },
      { idUtilisateur: '999999' },
    ]) {
      await esther.site('post', '/v1/ajustements', demande(essai)).expect(422);
    }
  });
});
