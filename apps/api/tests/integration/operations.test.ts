import {
  CodeVerification,
  CoursCrypto,
  DetailAchat,
  Fichier,
  Operation as LigneOperation,
  Parametre,
  Utilisateur,
} from '../../src/db/models';
import {
  schemaCodeNumero,
  schemaComptesMobileMoney,
} from '../../src/modules/comptesMobileMoney/comptesMobileMoney.schema';
import { schemaDestinataire, schemaDestinataires, schemaRenvoiCode } from '../../src/modules/operations/creation.schema';
import { schemaOperation } from '../../src/modules/operations/operations.schema';
import { codeErreur, conforme, lireCode, preparerApi, type Api } from './outils/base';
import { creerClient, type Client } from './outils/client';
import {
  ADRESSE_EXTERNE,
  ajouterCompte,
  attendu,
  BTC,
  coter,
  crediter,
  creer,
  demander,
  ouvrirOperations,
  registreSain,
  RESERVE,
  soldes,
  TXID,
  USDT,
} from './outils/operations';

const CLE = '0f8f3c5e-6a52-4b0e-9d1c-3f3f0a9d5b11';
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from('capture')]);

let api: Api;
let client: Client;
let marie: Client;
let idCompteMobileMoney: string;

beforeAll(async () => {
  api = await preparerApi('operations');
  await ouvrirOperations(api);
  client = await creerClient(api, 'client@exemple.test');
  marie = await creerClient(api, 'marie@exemple.test');
  await Utilisateur.update({ prenom: 'Marie', nom: 'Kavira' }, { where: { idUtilisateur: marie.idUtilisateur } });
  await Utilisateur.update({ niveauVerification: 1 }, { where: { idUtilisateur: client.idUtilisateur } });
  await crediter(api, client, USDT, '2000');
  idCompteMobileMoney = await ajouterCompte(client);
}, 120_000);
afterAll(async () => {
  try {
    expect(await api.contexte.registre.controler()).toEqual(registreSain);
  } finally {
    await api.fermer();
  }
});

const regler = async (cle: string, valeur: unknown) => {
  await Parametre.update({ valeur }, { where: { cle } });
  api.contexte.configuration.invalider();
};
const lire = async (reference: string, qui = client) =>
  conforme(schemaOperation, (await qui.site('get', `/v1/operations/${reference}`).expect(200)).body);
const agir = (reference: string, action: string, corps: object = {}, qui = client) =>
  qui.site('post', `/v1/operations/${reference}/${action}`, corps);
const expirerMaintenant = (reference: string) =>
  LigneOperation.update({ dateExpiration: new Date(Date.now() - 1000) }, { where: { reference } });
const achat = (surcharge: object = {}) => ({
  symbole: 'USDT',
  montantFiat: '50',
  idCompteMobileMoney,
  attendu: attendu('52.5', '50'),
  ...surcharge,
});

describe('comptes Mobile Money', () => {
  it("s'ajoutent avec un code lié au numéro, au nom du client", async () => {
    const saisie = { operateur: 'airtel', numero: '0991 234 567' };
    const envoi = await marie.site('post', '/v1/comptes-mobile-money/codes', saisie).expect(200);
    expect(conforme(schemaCodeNumero, envoi.body).numero).toBe('+243991234567');
    const code = lireCode(await api.dernierEmail('marie@exemple.test'));

    const autre = { operateur: 'airtel', numero: '0991 234 568', code };
    expect(codeErreur(await marie.site('post', '/v1/comptes-mobile-money', autre).expect(410))).toBe('CODE_EXPIRE');
    const faux = { ...saisie, code: code === '000000' ? '000001' : '000000' };
    expect(codeErreur(await marie.site('post', '/v1/comptes-mobile-money', faux).expect(422))).toBe('CODE_INVALIDE');

    const ajout = await marie.site('post', '/v1/comptes-mobile-money', { ...saisie, code }).expect(201);
    expect(conforme(schemaComptesMobileMoney, ajout.body).donnees).toMatchObject([
      { operateur: { nom: 'Airtel Money' }, nomTitulaire: 'Marie Kavira', estParDefaut: true, estVerifie: false },
    ]);
    expect(codeErreur(await marie.site('post', '/v1/comptes-mobile-money/codes', saisie).expect(409))).toBe(
      'NUMERO_DEJA_ENREGISTRE',
    );
  });

  it('se choisissent par défaut, se retirent et se retrouvent', async () => {
    const second = await ajouterCompte(marie, '+243991234599');
    const defaut = await marie.site('post', `/v1/comptes-mobile-money/${second}/par-defaut`).expect(200);
    const { donnees } = conforme(schemaComptesMobileMoney, defaut.body);
    expect(donnees.map(({ estParDefaut }) => estParDefaut)).toEqual([true, false]);
    expect(donnees[0]?.idCompteMobileMoney).toBe(second);

    const retrait = await marie.site('delete', `/v1/comptes-mobile-money/${second}`).expect(200);
    expect(conforme(schemaComptesMobileMoney, retrait.body).donnees).toMatchObject([{ estParDefaut: true }]);
    await marie.site('delete', `/v1/comptes-mobile-money/${second}`).expect(404);
    await client.site('delete', `/v1/comptes-mobile-money/${donnees[1]?.idCompteMobileMoney}`).expect(404);
  });

  it("refuse un opérateur absent du pays et un numéro d'un autre pays", async () => {
    const envoyer = (operateur: string, numero: string) =>
      marie.site('post', '/v1/comptes-mobile-money/codes', { operateur, numero });
    expect(codeErreur(await envoyer('wave', '0991 000 000').expect(409))).toBe('OPERATEUR_INDISPONIBLE');
    expect(codeErreur(await envoyer('airtel', '+33 6 12 34 56 78').expect(422))).toBe('VALIDATION_ECHOUEE');
  });
});

describe('cotations', () => {
  it('donne les montants des maquettes', async () => {
    expect(await coter(client, { type: 'achat', symbole: 'usdt', montant: '50' })).toMatchObject({
      montantFrais: '2.5',
      montantTotal: '52.5',
      uniteTotal: 'USD',
      montantRecu: '50',
      uniteRecue: 'USDT',
    });
    expect(await coter(client, { type: 'vente', symbole: 'USDT', montant: '10' })).toMatchObject({
      montantFrais: '0.3',
      montantRecu: '9.7',
      uniteRecue: 'USD',
    });
    expect(await coter(client, { type: 'envoi', symbole: 'USDT', montant: '20' })).toMatchObject({ montantTotal: '20.4' });
    expect(
      await coter(client, { type: 'retrait', symbole: 'USDT', montant: '30', reseau: 'TRC20' }),
    ).toMatchObject({ montantFrais: '1', montantRecu: '29', reseau: 'TRC20' });
    expect(
      await coter(client, { type: 'conversion', symbole: 'USDT', symboleCible: 'BTC', montant: '25' }),
    ).toMatchObject({ montantFrais: '0.25', montantRecu: '0.00061875', tauxConversion: '0.000025' });
  });

  it.each([
    ['type=achat&symbole=USDT&montant=9.99', 422, 'MONTANT_TROP_FAIBLE'],
    ['type=achat&symbole=USDT&montant=1000.01', 422, 'MONTANT_TROP_ELEVE'],
    ['type=achat&symbole=USDT&montant=50.001', 422, 'VALIDATION_ECHOUEE'],
    ['type=achat&symbole=XYZ&montant=50', 404, 'RESSOURCE_INTROUVABLE'],
    ['type=achat&symbole=ETH&montant=50', 503, 'COURS_INDISPONIBLE'],
    ['type=vente&symbole=USDT&montant=4.99', 422, 'MONTANT_TROP_FAIBLE'],
    ['type=vente&symbole=BTC&montant=0.0001', 422, 'MONTANT_TROP_FAIBLE'],
    ['type=conversion&symbole=USDT&montant=5', 404, 'RESSOURCE_INTROUVABLE'],
    ['type=conversion&symbole=USDT&symboleCible=USDT&montant=5', 422, 'VALIDATION_ECHOUEE'],
    ['type=conversion&symbole=USDT&symboleCible=BTC&montant=0.0001', 422, 'MONTANT_TROP_FAIBLE'],
    ['type=envoi&symbole=USDT&montant=0', 422, 'MONTANT_TROP_FAIBLE'],
    ['type=envoi&symbole=USDT&montant=-5', 422, 'VALIDATION_ECHOUEE'],
    ['type=retrait&symbole=USDT&montant=1.5&reseau=TRC20', 422, 'MONTANT_TROP_FAIBLE'],
    ['type=retrait&symbole=USDT&montant=30&reseau=BEP20', 422, 'VALIDATION_ECHOUEE'],
    ['type=retrait&symbole=BTC&montant=1&reseau=TRC20', 409, 'OPERATION_INDISPONIBLE'],
  ])('refuse %s', async (requete, statut, code) => {
    expect(codeErreur(await client.site('get', `/v1/cotations?${requete}`).expect(statut))).toBe(code);
  });

  it("n'utilise jamais un cours trop ancien", async () => {
    const derniers = await CoursCrypto.findAll({ where: { idCrypto: BTC } });
    await CoursCrypto.update({ dateCours: new Date(Date.now() - 16 * 60_000) }, { where: { idCrypto: BTC } });
    const refus = await client.site('get', '/v1/cotations?type=achat&symbole=BTC&montant=50').expect(503);
    expect(codeErreur(refus)).toBe('COURS_INDISPONIBLE');
    await CoursCrypto.update({ dateCours: new Date() }, { where: { idCours: derniers.map(({ idCours }) => idCours) } });
  });
});

describe('achat', () => {
  it('se crée, se paie et garde sa preuve', async () => {
    const operation = await creer(client, 'achats', achat());
    expect(operation).toMatchObject({
      type: 'achat',
      statut: 'enAttentePaiement',
      montantTotal: '52.5',
      montantRecu: '50',
      uniteRecue: 'USDT',
      pourcentageFrais: '5',
      viaPortefeuille: true,
      tiers: 'Airtel Money',
      paiement: { numeroMarchand: '+243990000210', titulaire: 'Fold Company SARL', preuveEnvoyee: false },
    });
    expect(operation.reference).toMatch(/^CE-\d{5}$/);
    expect(operation.etapes.map(({ statut }) => statut)).toEqual(['initie', 'enAttentePaiement']);
    const minutes = (Date.parse(operation.dateExpiration ?? '') - Date.now()) / 60_000;
    expect(minutes).toBeGreaterThan(14);
    expect(minutes).toBeLessThanOrEqual(15);

    const { reference } = operation;
    const image = (contenu: Buffer, qui = client) =>
      qui.site('post', `/v1/operations/${reference}/preuve`).set('Content-Type', 'image/png').send(contenu);
    expect(codeErreur(await image(Buffer.from('texte')).expect(422))).toBe('FORMAT_IMAGE_REFUSE');
    await image(PNG, marie).expect(404);
    await image(PNG).expect(200);
    const premiere = (await DetailAchat.findOne({ rejectOnEmpty: true })).idFichierPreuve ?? '';
    expect((await image(PNG).expect(200)).body).toMatchObject({ paiement: { preuveEnvoyee: true } });
    expect((await Fichier.findByPk(premiere))?.dateSuppressionPrevue).not.toBeNull();

    const declare = await agir(reference, 'paiement', { idTransaction: 'mp2606.0915' }).expect(200);
    expect(conforme(schemaOperation, declare.body)).toMatchObject({
      statut: 'paiementDeclare',
      paiement: { idTransaction: 'MP2606.0915' },
    });
    // Une seconde déclaration complète la première, sans nouvelle étape.
    expect((await agir(reference, 'paiement', { idTransaction: 'MP2606.0916' }).expect(200)).body).toMatchObject({
      paiement: { idTransaction: 'MP2606.0916' },
      etapes: [{}, {}, { statut: 'paiementDeclare' }],
    });
    expect(codeErreur(await agir(reference, 'annulation').expect(409))).toBe('STATUT_INCOMPATIBLE');
    expect(await soldes(api, client)).toEqual({ USDT: ['2000', '0'] });
  });

  it("n'en crée qu'un pour deux envois identiques, même simultanés", async () => {
    const reponses = await Promise.all(Array.from({ length: 5 }, () => demander(client, 'achats', achat(), CLE)));
    expect(reponses.map(({ status }) => status)).toEqual([201, 201, 201, 201, 201]);
    const references = reponses.map(({ body }) => (body as { reference: string }).reference);
    expect(new Set(references).size).toBe(1);
    expect(await LigneOperation.count({ where: { cleIdempotence: CLE } })).toBe(1);

    const autreMontant = await demander(client, 'achats', achat({ montantFiat: '60', attendu: attendu('63', '60') }), CLE);
    expect(autreMontant.status).toBe(409);
    expect(codeErreur(autreMontant)).toBe('IDEMPOTENCE_CONFLIT');
    // La clé d'un client n'a pas de sens pour un autre, et une clé est obligatoire.
    expect(codeErreur(await demander(marie, 'achats', achat(), CLE))).toBe('RESSOURCE_INTROUVABLE');
    expect(codeErreur(await client.site('post', '/v1/operations/achats', achat()).expect(422))).toBe('VALIDATION_ECHOUEE');
    await agir(references[0] ?? '', 'annulation').expect(200);
  });

  it('refuse des montants que le client na pas vus', async () => {
    await regler('frais.achat.pourcentage', '6');
    const refus = await demander(client, 'achats', achat()).expect(409);
    expect(codeErreur(refus)).toBe('COTATION_MODIFIEE');
    await regler('frais.achat.pourcentage', '5');
  });

  it('garde les frais de sa création', async () => {
    const { reference } = await creer(client, 'achats', achat());
    await regler('frais.achat.pourcentage', '9');
    expect(await lire(reference)).toMatchObject({ pourcentageFrais: '5', montantFrais: '2.5', montantTotal: '52.5' });
    await regler('frais.achat.pourcentage', '5');
    const annule = await agir(reference, 'annulation').expect(200);
    expect(annule.body).toMatchObject({ statut: 'annule', motifEchec: 'Annulé par le client' });
  });

  it("respecte le plafond du niveau, sans compter les ordres annulés", async () => {
    const compteMarie = await ajouterCompte(marie, '+243991234511');
    const corps = achat({ montantFiat: '60', idCompteMobileMoney: compteMarie, attendu: attendu('63', '60') });
    const [premier, second] = await Promise.all([demander(marie, 'achats', corps), demander(marie, 'achats', corps)]);
    const refus = premier.status === 201 ? second : premier;
    expect([premier.status, second.status].sort()).toEqual([201, 422]);
    expect(refus.body).toMatchObject({
      erreur: { code: 'PLAFOND_DEPASSE', details: { plafond: '100', reste: '40', unite: 'USD' } },
    });
    const { reference } = (refus === second ? premier : second).body as { reference: string };
    await agir(reference, 'annulation', {}, marie).expect(200);
    await creer(marie, 'achats', { ...corps, montantFiat: '100', attendu: attendu('105', '100') });
  });

  it('va vers une adresse externe valide, jamais vers une adresse de Congo Exchange', async () => {
    const vers = (adresseReception: string) => demander(client, 'achats', achat({ adresseReception, reseau: 'TRC20' }));
    expect(codeErreur(await vers('TJRabPrwbZy45sbavfcjinPJC18kjpRTv9').expect(422))).toBe('VALIDATION_ECHOUEE');
    expect(codeErreur(await vers(RESERVE).expect(422))).toBe('VALIDATION_ECHOUEE');
    expect((await vers(ADRESSE_EXTERNE).expect(201)).body).toMatchObject({
      viaPortefeuille: false,
      adresse: ADRESSE_EXTERNE,
      reseau: { code: 'TRC20' },
    });
    const sansReseau = achat({ adresseReception: ADRESSE_EXTERNE });
    expect(codeErreur(await demander(client, 'achats', sansReseau).expect(422))).toBe('VALIDATION_ECHOUEE');
  });

  it('expire sans paiement, mais pas après une déclaration', async () => {
    const impaye = await creer(client, 'achats', achat());
    const paye = await creer(client, 'achats', achat());
    await agir(paye.reference, 'paiement').expect(200);
    await expirerMaintenant(impaye.reference);
    await expirerMaintenant(paye.reference);
    expect(codeErreur(await agir(impaye.reference, 'paiement').expect(409))).toBe('OPERATION_EXPIREE');
    expect(await api.contexte.tachesPlanifiees.executer('ordres.expirer')).toBe('reussie');
    expect(await lire(impaye.reference)).toMatchObject({ statut: 'annule', motifEchec: 'Non payé' });
    expect((await lire(impaye.reference)).etapes.at(-1)).toMatchObject({ statut: 'annule', auteur: 'systeme' });
    expect((await lire(paye.reference)).statut).toBe('paiementDeclare');
  });

  it('est suspendu pendant la maintenance, sans perdre une demande déjà reçue', async () => {
    const cle = 'maintenance-0000000001';
    const { reference } = await creer(client, 'achats', achat(), cle);
    await regler('maintenance.active', true);
    expect(codeErreur(await demander(client, 'achats', achat()).expect(503))).toBe('MAINTENANCE');
    expect((await creer(client, 'achats', achat(), cle)).reference).toBe(reference);
    await regler('maintenance.active', false);
  });
});

describe('vente', () => {
  const vente = (surcharge: object = {}) => ({
    symbole: 'USDT',
    montantCrypto: '10',
    idCompteMobileMoney,
    depuisPortefeuille: true,
    attendu: attendu('10', '9.7'),
    ...surcharge,
  });

  it('bloque les cryptos du portefeuille et passe directement à la vérification', async () => {
    const operation = await creer(client, 'ventes', vente());
    expect(operation).toMatchObject({
      statut: 'enVerification',
      montantFiat: '9.7',
      montantRecu: '9.7',
      uniteRecue: 'USD',
      viaPortefeuille: true,
      paiement: null,
      dateExpiration: null,
    });
    expect(await soldes(api, client)).toEqual({ USDT: ['1990', '10'] });
    await agir(operation.reference, 'annulation').expect(409);
    await agir(operation.reference, 'paiement', { txid: TXID }).expect(409);
  });

  it('refuse un solde insuffisant sans rien enregistrer', async () => {
    const avant = await LigneOperation.count();
    const corps = vente({ symbole: 'BTC', montantCrypto: '0.001', attendu: attendu('0.001', '38.8') });
    expect(codeErreur(await demander(client, 'ventes', corps).expect(409))).toBe('SOLDE_INSUFFISANT');
    expect(await LigneOperation.count()).toBe(avant);
  });

  it("donne l'adresse de réserve quand le client envoie ses cryptos", async () => {
    const operation = await creer(client, 'ventes', vente({ depuisPortefeuille: false, reseau: 'TRC20' }));
    expect(operation).toMatchObject({ statut: 'enAttentePaiement', adresse: RESERVE, viaPortefeuille: false });
    const minutes = (Date.parse(operation.dateExpiration ?? '') - Date.now()) / 60_000;
    expect(minutes).toBeGreaterThan(29);
    const declare = await agir(operation.reference, 'paiement', { txid: TXID.toUpperCase() }).expect(200);
    expect(declare.body).toMatchObject({ statut: 'paiementDeclare', txid: TXID, confirmations: 0, confirmationsRequises: 19 });
    expect(await soldes(api, client)).toEqual({ USDT: ['1990', '10'] });
  });
});

describe('conversion', () => {
  it('échange aussitôt une crypto contre une autre', async () => {
    const corps = { symbole: 'USDT', symboleCible: 'BTC', montantCrypto: '25', attendu: attendu('25', '0.00061875') };
    const operation = await creer(client, 'conversions', corps);
    expect(operation).toMatchObject({
      statut: 'termine',
      cible: { symbole: 'BTC', montant: '0.00061875' },
      montantRecu: '0.00061875',
      uniteRecue: 'BTC',
      montantFrais: '0.25',
    });
    expect(operation.dateFin).not.toBeNull();
    expect(await soldes(api, client)).toEqual({ USDT: ['1965', '10'], BTC: ['0.00061875', '0'] });
  });
});

describe('envoi', () => {
  const envoi = (surcharge: object = {}) => ({
    symbole: 'USDT',
    montantCrypto: '20',
    email: 'marie@exemple.test',
    message: 'Merci',
    attendu: attendu('20.4', '20'),
    ...surcharge,
  });

  it('trouve le destinataire sans dévoiler son nom complet', async () => {
    const chercher = (email: string) => client.site('post', '/v1/operations/destinataires', { email });
    expect(conforme(schemaDestinataire, (await chercher('Marie@exemple.test').expect(200)).body)).toEqual({
      nom: 'Marie K.',
      email: 'marie@exemple.test',
      estVerifie: false,
    });
    expect(codeErreur(await chercher('inconnu@exemple.test').expect(404))).toBe('DESTINATAIRE_INTROUVABLE');
    await chercher('client@exemple.test').expect(422);
  });

  it('arrive aussitôt chez le destinataire, qui le voit dans son activité', async () => {
    const operation = await creer(client, 'envois', envoi());
    expect(operation).toMatchObject({ statut: 'termine', tiers: 'Marie K.', montantTotal: '20.4', estRecu: false });
    expect((await soldes(api, client)).USDT).toEqual(['1944.6', '10']);
    expect(await soldes(api, marie)).toEqual({ USDT: ['20', '0'] });
    expect(await lire(operation.reference, marie)).toMatchObject({
      estRecu: true,
      tiers: 'Roland R.',
      montantRecu: '20',
      montantTotal: '20',
      montantFrais: '0',
      pourcentageFrais: '0',
      message: 'Merci',
    });
    const { objet, texte } = await api.dernierEmail('marie@exemple.test');
    expect(objet).toBe('Vous avez reçu 20,00 USDT');
    expect(texte).toContain('Roland R. vous a envoyé 20,00 USDT');
    const recents = await client.site('get', '/v1/operations/destinataires').expect(200);
    expect(conforme(schemaDestinataires, recents.body).donnees.map(({ nom }) => nom)).toEqual(['Marie K.']);
  });

  it("attend un contrôle au-delà du seuil, sans que le destinataire ne le voie", async () => {
    const corps = envoi({ montantCrypto: '300.01', attendu: attendu('306.0102', '300.01') });
    const operation = await creer(client, 'envois', corps);
    expect(operation.statut).toBe('enVerification');
    expect((await soldes(api, client)).USDT).toEqual(['1638.5898', '316.0102']);
    expect(await soldes(api, marie)).toEqual({ USDT: ['20', '0'] });
    await marie.site('get', `/v1/operations/${operation.reference}`).expect(404);
    await agir(operation.reference, 'annulation').expect(409);
  });
});

describe('retrait', () => {
  const retrait = (surcharge: object = {}) => ({
    symbole: 'USDT',
    montantCrypto: '30',
    reseau: 'TRC20',
    adresse: ADRESSE_EXTERNE,
    attendu: attendu('30', '29'),
    ...surcharge,
  });
  const bloque = async () => (await soldes(api, client)).USDT?.[1];

  it("exige une identité vérifiée, une adresse valide et un montant sous le plafond", async () => {
    expect(codeErreur(await demander(marie, 'retraits', retrait()).expect(403))).toBe('IDENTITE_REQUISE');
    expect(codeErreur(await demander(client, 'retraits', retrait({ adresse: RESERVE })).expect(422))).toBe('VALIDATION_ECHOUEE');
    const enorme = retrait({ montantCrypto: '1000.01', attendu: attendu('1000.01', '990.0099') });
    expect((await demander(client, 'retraits', enorme).expect(422)).body).toMatchObject({
      erreur: { code: 'PLAFOND_DEPASSE', details: { plafond: '1000', reste: '1000', unite: 'USDT' } },
    });
  });

  it('bloque le montant, puis attend le code reçu par email', async () => {
    const { reference, statut, montantRecu } = await creer(client, 'retraits', retrait());
    expect([statut, montantRecu]).toEqual(['initie', '29']);
    expect(await bloque()).toBe('346.0102');
    const { objet, texte } = await api.dernierEmail('client@exemple.test');
    expect(objet).toBe('Votre code de retrait');
    expect(texte).toContain(`30,00 USDT vers l'adresse ${ADRESSE_EXTERNE}`);
    const code = lireCode({ destinataire: '', objet, texte });

    const faux = await agir(reference, 'confirmation', { code: code === '000000' ? '000001' : '000000' }).expect(422);
    expect(faux.body).toMatchObject({ erreur: { code: 'CODE_INVALIDE', details: { essaisRestants: 4 } } });
    expect(codeErreur(await agir(reference, 'code').expect(429))).toBe('CODE_DEJA_ENVOYE');
    const confirme = await agir(reference, 'confirmation', { code }).expect(200);
    expect(confirme.body).toMatchObject({ statut: 'enVerification' });
    await agir(reference, 'confirmation', { code }).expect(409);
    await agir(reference, 'annulation').expect(409);
  });

  it("rend le montant quand le client annule ou ne confirme pas", async () => {
    const vieillir = () =>
      CodeVerification.update({ dateCreation: new Date(Date.now() - 90_000) }, { where: { objet: 'retrait' } });
    await vieillir();
    const annule = await creer(client, 'retraits', retrait());
    expect(await bloque()).toBe('376.0102');
    await agir(annule.reference, 'annulation').expect(200);
    expect(await bloque()).toBe('346.0102');

    await vieillir();
    const oublie = await creer(client, 'retraits', retrait());
    await vieillir();
    conforme(schemaRenvoiCode, (await agir(oublie.reference, 'code').expect(200)).body);
    await expirerMaintenant(oublie.reference);
    expect(await api.contexte.tachesPlanifiees.executer('ordres.expirer')).toBe('reussie');
    expect(await lire(oublie.reference)).toMatchObject({ statut: 'annule', motifEchec: 'Code non confirmé' });
    expect(await bloque()).toBe('346.0102');
  });

  it("passe directement à l'équipe si le code n'est pas exigé", async () => {
    await regler('retraits.codeConfirmation', false);
    expect((await creer(client, 'retraits', retrait())).statut).toBe('enVerification');
    await regler('retraits.codeConfirmation', true);
  });
});
