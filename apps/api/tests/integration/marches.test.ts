import { CoursCrypto, Cryptomonnaie, ExecutionTache, TachePlanifiee, TauxChange } from '../../src/db/models';
import { schemaCompte } from '../../src/modules/compte/compte.schema';
import {
  schemaFavoris,
  schemaHistorique,
  schemaMarche,
  schemaMarches,
} from '../../src/modules/cours/cours.schema';
import type { CoursLu } from '../../src/modules/cours/fournisseurCours';
import { schemaOperation, schemaOperations } from '../../src/modules/operations/operations.schema';
import { schemaPortefeuille } from '../../src/modules/portefeuille/portefeuille.schema';
import { codeErreur, conforme, navigateur, preparerApi, type Api } from './outils/base';
import { creerClient, type Client } from './outils/client';

const HEURE = 3_600_000;
const JOUR = 24 * HEURE;
const ilYA = (ms: number) => new Date(Date.now() - ms);

let api: Api;
let client: Client;
let reponseFournisseur: () => Promise<CoursLu[]>;
const demandes: string[][] = [];

const coursLu = (identifiant: string, prixUsd: string, reste: Partial<CoursLu> = {}): CoursLu => ({
  identifiant,
  prixUsd,
  variation24h: '1.6123',
  volume24hUsd: '11200000000',
  capitalisationUsd: '171900000000',
  plusHaut24hUsd: '1452.1',
  plusBas24hUsd: '1401.36',
  rangCapitalisation: 2,
  dateCours: new Date(),
  ...reste,
});
const TOUS = () => [
  coursLu('tether', '1', { variation24h: '0' }),
  coursLu('bitcoin', '40000', { variation24h: '-20' }),
  coursLu('ethereum', '1428.8'),
  coursLu('binancecoin', '430.66'),
  coursLu('solana', '55.62'),
  coursLu('tron', '0.2799'),
];

beforeAll(async () => {
  api = await preparerApi('marches', {
    fournisseurCours: {
      lire: (identifiants) => {
        demandes.push(identifiants);
        return reponseFournisseur();
      },
    },
  });
  client = await creerClient(api, 'marches@exemple.test');
}, 120_000);
afterAll(() => api.fermer());
beforeEach(() => {
  reponseFournisseur = () => Promise.resolve(TOUS());
  api.contexte.marches.invalider();
});

const executer = (code: string) => api.contexte.tachesPlanifiees.executer(code);
const derniereExecution = () =>
  ExecutionTache.findOne({ order: [['idExecutionTache', 'DESC']], rejectOnEmpty: true });
const lire = async (chemin: string) => (await navigateur(api.app)('get', chemin).expect(200)).body as unknown;

describe('cours et marchés', () => {
  it('liste les cryptos sans prix tant que rien n\'a été relevé', async () => {
    const { donnees } = conforme(schemaMarches, await lire('/v1/marches'));
    expect(donnees.map(({ symbole }) => symbole)).toEqual(['USDT', 'BTC', 'ETH', 'BNB', 'SOL', 'TRX']);
    expect(donnees.every(({ prixUsd, courbe7j }) => prixUsd === null && courbe7j.length === 0)).toBe(true);
  });

  it('relève les cours, une seule fois par date', async () => {
    const releve = TOUS();
    reponseFournisseur = () => Promise.resolve(releve);
    expect(await executer('cours.actualiser')).toBe('reussie');
    expect(demandes.at(-1)).toEqual(['tether', 'bitcoin', 'ethereum', 'binancecoin', 'solana', 'tron']);
    expect(await executer('cours.actualiser')).toBe('reussie');
    expect(await CoursCrypto.count()).toBe(6);

    api.contexte.marches.invalider();
    const { donnees } = conforme(schemaMarches, await lire('/v1/marches'));
    expect(donnees[2]).toMatchObject({ symbole: 'ETH', prixUsd: '1428.8', variation24h: '1.612', courbe7j: ['1428.8'] });
    expect(conforme(schemaMarche, await lire('/v1/marches/eth'))).toMatchObject({
      rangCapitalisation: 2,
      plusHaut24hUsd: '1452.1',
      plusBas24hUsd: '1401.36',
      capitalisationUsd: '171900000000',
    });
    expect(codeErreur(await navigateur(api.app)('get', '/v1/marches/XYZ').expect(404))).toBe('RESSOURCE_INTROUVABLE');
  });

  it('garde les cours reçus et signale les absents', async () => {
    reponseFournisseur = () => Promise.resolve(TOUS().slice(0, 4).map((c) => ({ ...c, variation24h: '1000.5' })));
    expect(await executer('cours.actualiser')).toBe('echouee');
    expect((await derniereExecution()).erreur).toBe('Cours absents chez le fournisseur : SOL, TRX');
    const dernier = await CoursCrypto.findOne({ where: { idCrypto: '2' }, order: [['idCours', 'DESC']] });
    expect(dernier?.variation24h).toBeNull();
    expect(await CoursCrypto.count()).toBe(10);
  });

  it("note l'échec du fournisseur sans détail technique et garde les anciens cours", async () => {
    reponseFournisseur = () => Promise.reject(new TypeError('fetch failed: secret'));
    expect(await executer('cours.actualiser')).toBe('echouee');
    expect(await derniereExecution()).toMatchObject({ statut: 'echouee', erreur: 'TypeError' });
    expect(await CoursCrypto.count()).toBe(10);
  });

  it('échantillonne un historique et allège les cours anciens', async () => {
    await CoursCrypto.destroy({ where: {} });
    const ajouter = (dates: Date[]) =>
      CoursCrypto.bulkCreate(dates.map((dateCours, i) => ({ idCrypto: '3', prixUsd: String(1000 + i), dateCours })));
    const debutHeure = (ms: number) => Math.floor((Date.now() - ms) / HEURE) * HEURE;
    const debutJour = (ms: number) => Math.floor((Date.now() - ms) / JOUR) * JOUR;
    const parMinute = (debut: number, pas: number) => Array.from({ length: 5 }, (_, i) => new Date(debut + i * pas));
    await ajouter(parMinute(debutHeure(2 * HEURE), 60_000));
    await ajouter(parMinute(debutHeure(5 * JOUR), 60_000));
    await ajouter(parMinute(debutJour(200 * JOUR), HEURE));

    const points = async (periode: string) =>
      conforme(schemaHistorique, await lire(`/v1/marches/ETH/historique?periode=${periode}`)).donnees;
    expect((await points('24h')).map(({ prixUsd }) => prixUsd)).toEqual(['1004']);
    expect(await points('7j')).toHaveLength(2);
    expect(await points('1a')).toHaveLength(3);
    await navigateur(api.app)('get', '/v1/marches/ETH/historique?periode=2a').expect(422);

    expect(await executer('cours.alleger')).toBe('reussie');
    const restants = await CoursCrypto.findAll({ order: [['dateCours', 'ASC']] });
    expect(restants.map(({ prixUsd }) => Number(prixUsd))).toEqual([1004, 1004, 1000, 1001, 1002, 1003, 1004]);
  });

  it('gère les favoris de chaque client', async () => {
    const { site } = client;
    await site('put', '/v1/favoris/ETH').expect(204);
    await site('put', '/v1/favoris/btc').expect(204);
    await site('put', '/v1/favoris/ETH').expect(204);
    const favoris = async () => conforme(schemaFavoris, (await site('get', '/v1/favoris').expect(200)).body).donnees;
    expect(await favoris()).toEqual(['ETH', 'BTC']);
    await site('delete', '/v1/favoris/ETH').expect(204);
    await site('delete', '/v1/favoris/ETH').expect(204);
    expect(await favoris()).toEqual(['BTC']);
    await site('put', '/v1/favoris/XYZ').expect(404);
    await navigateur(api.app)('get', '/v1/favoris').expect(401);
  });
});

describe('tâches planifiées', () => {
  it("n'exécute pas deux fois la même tâche en même temps", async () => {
    let terminer = () => {};
    reponseFournisseur = () => new Promise((resoudre) => (terminer = () => resoudre(TOUS())));
    const nombre = demandes.length;
    const premiere = executer('cours.actualiser');
    while (demandes.length === nombre) await new Promise((suite) => setTimeout(suite, 10));
    expect(await executer('cours.actualiser')).toBe('ignoree');
    terminer();
    expect(await premiere).toBe('reussie');
    reponseFournisseur = () => Promise.resolve(TOUS());
    expect(await executer('cours.actualiser')).toBe('reussie');
  });

  it('respecte la désactivation, clôt une exécution interrompue et oublie les anciennes', async () => {
    const tache = await TachePlanifiee.findOne({ where: { code: 'cours.alleger' }, rejectOnEmpty: true });
    const { idTachePlanifiee } = tache;
    await tache.update({ estActive: false });
    expect(await executer('cours.alleger')).toBe('ignoree');
    await tache.update({ estActive: true });

    const interrompue = await ExecutionTache.create({ idTachePlanifiee, statut: 'enCours', dateDebut: ilYA(HEURE) });
    const ancienne = await ExecutionTache.create({ idTachePlanifiee, statut: 'reussie', dateDebut: ilYA(31 * JOUR) });
    expect(await executer('cours.alleger')).toBe('reussie');
    await interrompue.reload();
    expect(interrompue).toMatchObject({ statut: 'echouee', erreur: 'Exécution interrompue' });
    expect(await ExecutionTache.findByPk(ancienne.idExecutionTache)).toBeNull();
    await expect(executer('inconnue')).rejects.toThrow('Tâche inconnue');
  });
});

describe('portefeuille', () => {
  const portefeuille = async (requete = '') =>
    conforme(schemaPortefeuille, (await client.site('get', `/v1/portefeuille${requete}`).expect(200)).body);
  const crediter = (idCrypto: string, montant: string, type: 'clientDisponible' | 'clientBloque') =>
    api.contexte.sequelize.transaction((transaction) =>
      api.contexte.registre.enregistrer(
        {
          libelle: 'Essai',
          lignes: [
            { compte: { type: 'reserveCrypto', idCrypto }, sens: 'debit', montant },
            { compte: { type, idUtilisateur: client.idUtilisateur, idCrypto }, sens: 'credit', montant },
          ],
        },
        transaction,
      ),
    );

  it("vaut zéro pour un nouveau client, avec l'équivalent local", async () => {
    expect(await portefeuille()).toMatchObject({
      codeDevise: 'USD',
      valeurTotale: '0.00',
      variation24h: '0.00',
      estComplete: true,
      equivalentLocal: { codeDevise: 'CDF', valeurTotale: '0' },
      gainsParrainage: { codeDevise: 'USD', montant: '0', nombreFilleuls: 0 },
    });
  });

  it('estime les soldes disponibles et bloqués au dernier cours', async () => {
    await crediter('1', '100', 'clientDisponible');
    await crediter('2', '0.0015', 'clientDisponible');
    await crediter('2', '0.0005', 'clientBloque');
    const lu = await portefeuille();
    // 100 USDT et 0,002 BTC à 40 000 $, qui valait 50 000 $ la veille.
    expect(lu).toMatchObject({
      valeurTotale: '180.00',
      variation24h: '-20.00',
      equivalentLocal: { codeDevise: 'CDF', valeurTotale: '432000' },
    });
    expect(lu.actifs[1]).toMatchObject({ symbole: 'BTC', disponible: '0.0015', enAttente: '0.0005', valeur: '80.00' });
    expect(await portefeuille('?devise=CDF')).toMatchObject({
      codeDevise: 'CDF',
      valeurTotale: '432000',
      equivalentLocal: null,
    });
  });

  it("change la devise d'affichage et refuse une devise sans taux", async () => {
    const { site } = client;
    const modifie = await site('patch', '/v1/compte/preferences', { codeDeviseAffichage: 'CDF', theme: 'sombre' });
    expect(conforme(schemaCompte, modifie.body)).toMatchObject({ codeDeviseAffichage: 'CDF', theme: 'sombre' });
    expect((await portefeuille()).codeDevise).toBe('CDF');
    expect(await TauxChange.count({ where: { idDevise: '6' } })).toBe(0);
    for (const code of ['NGN', 'EUR']) {
      const refus = await site('patch', '/v1/compte/preferences', { codeDeviseAffichage: code }).expect(422);
      expect(codeErreur(refus)).toBe('DEVISE_INDISPONIBLE');
      await site('get', `/v1/portefeuille?devise=${code}`).expect(422);
    }
    await site('patch', '/v1/compte/preferences', {}).expect(422);
  });

  it("annonce une estimation incomplète quand un cours manque, sans l'inventer", async () => {
    await Cryptomonnaie.create({ symbole: 'XRP', nom: 'XRP', ordreAffichage: 99 });
    api.contexte.marches.invalider();
    expect((await portefeuille('?devise=USD')).actifs.map(({ symbole }) => symbole)).not.toContain('XRP');
    const { idCrypto } = await Cryptomonnaie.findOne({ where: { symbole: 'XRP' }, rejectOnEmpty: true });
    await crediter(idCrypto, '7', 'clientDisponible');
    const lu = await portefeuille('?devise=USD');
    expect(lu).toMatchObject({ estComplete: false, valeurTotale: '180.00' });
    expect(lu.actifs.at(-1)).toMatchObject({ symbole: 'XRP', disponible: '7', valeur: null });
  });
});

describe('activité', () => {
  let autre: Client;
  const inserer = (sql: string, replacements: Record<string, unknown> = {}) =>
    api.contexte.sequelize.query(sql, { replacements });

  beforeAll(async () => {
    autre = await creerClient(api, 'autre@exemple.test');
    const operation = (reference: string, type: string, statut: string, jours: number, idUtilisateur: string) =>
      inserer(
        `INSERT INTO operations (reference, idUtilisateur, type, statut, idCrypto, idCryptoReseau, montantCrypto,
           montantFiat, codeDevise, coursApplique, pourcentageFrais, montantFrais, uniteFrais, montantTotal,
           cleIdempotence, plateforme, dateCreation)
         VALUES (:reference, :idUtilisateur, :type, :statut, 1, 1, '50', '50', 'USD', '1', '5', '2.5', 'USD', '52.5',
           :reference, 'web', :date)`,
        { reference, type, statut, idUtilisateur, date: ilYA(jours * JOUR) },
      );
    const { idUtilisateur } = client;
    await operation('CE-10001', 'conversion', 'termine', 40, idUtilisateur);
    await operation('CE-10002', 'envoi', 'termine', 20, idUtilisateur);
    await operation('CE-10003', 'depot', 'confirme', 10, idUtilisateur);
    await operation('CE-10004', 'achat', 'enVerification', 1, idUtilisateur);
    await operation('CE-20001', 'achat', 'termine', 1, autre.idUtilisateur);
    const id = (reference: string) => `(SELECT idOperation FROM operations WHERE reference = '${reference}')`;
    await inserer(
      `INSERT INTO detailsConversions (idOperation, idCryptoCible, montantCible, tauxConversion)
       VALUES (${id('CE-10001')}, 2, '0.00125', '0.000025')`,
    );
    await inserer(
      `INSERT INTO detailsEnvois (idOperation, idUtilisateurDestinataire, message)
       VALUES (${id('CE-10002')}, :destinataire, 'Merci')`,
      { destinataire: autre.idUtilisateur },
    );
    await inserer(
      "INSERT INTO adressesDepotClients (idUtilisateur, idCryptoReseau, adresse) VALUES (:idUtilisateur, 1, 'TAdresse')",
      { idUtilisateur },
    );
    await inserer(
      `INSERT INTO detailsDepots (idOperation, idAdresseDepot, txid, confirmations)
       VALUES (${id('CE-10003')}, (SELECT idAdresseDepot FROM adressesDepotClients), 'abc123', 12)`,
    );
    await inserer(
      `INSERT INTO comptesMobileMoney (idUtilisateur, idOperateurPays, numero, nomTitulaire)
       VALUES (:idUtilisateur, 1, '+243970000412', 'Roland Rugenge')`,
      { idUtilisateur },
    );
    await inserer("INSERT INTO comptesMarchands (idOperateurPays, numero, nomTitulaire) VALUES (1, '+243990000210', 'Essai')");
    await inserer(
      `INSERT INTO detailsAchats (idOperation, idCompteMobileMoney, idCompteMarchand)
       VALUES (${id('CE-10004')}, (SELECT idCompteMobileMoney FROM comptesMobileMoney), (SELECT idCompteMarchand FROM comptesMarchands))`,
    );
    await inserer(
      `INSERT INTO etapesOperations (idOperation, statutPrecedent, statutNouveau, auteur, dateCreation) VALUES
       (${id('CE-10004')}, 'initie', 'enAttentePaiement', 'client', '2026-12-01 08:00:00'),
       (${id('CE-10004')}, 'enAttentePaiement', 'enVerification', 'client', '2026-12-01 08:04:00')`,
    );
  });

  const activite = async (requete = '') =>
    conforme(schemaOperations, (await client.site('get', `/v1/operations${requete}`).expect(200)).body);
  const references = async (requete: string) => (await activite(requete)).donnees.map(({ reference }) => reference);

  it('liste les opérations du client, page par page', async () => {
    const page = await activite('?limite=3');
    expect(page.donnees.map(({ reference }) => reference)).toEqual(['CE-10004', 'CE-10003', 'CE-10002']);
    expect(page.total).toBe(4);
    const suite = await activite(`?limite=3&curseur=${page.curseurSuivant}`);
    expect(suite).toMatchObject({ total: 4, curseurSuivant: null, donnees: [{ reference: 'CE-10001' }] });
    expect(page.donnees.map(({ tiers }) => tiers)).toEqual(['Airtel Money', null, 'Roland R.']);
    expect(suite.donnees[0]?.cible).toEqual({ symbole: 'BTC', decimales: 8, montant: '0.00125' });
  });

  it('filtre par type, statut, période, crypto et référence', async () => {
    expect(await references('?type=achat,depot')).toEqual(['CE-10004', 'CE-10003']);
    expect(await references('?statut=termine')).toEqual(['CE-10002', 'CE-10001']);
    expect(await references(`?dateDebut=${ilYA(30 * JOUR).toISOString()}&dateFin=${ilYA(5 * JOUR).toISOString()}`))
      .toEqual(['CE-10003', 'CE-10002']);
    expect(await references('?recherche=ce-1000')).toHaveLength(4);
    expect(await references('?recherche=CE-2')).toEqual([]);
    expect(await references('?symbole=BTC')).toEqual([]);
    for (const requete of ['type=inconnu', 'recherche=%25', 'limite=500', 'dateDebut=hier']) {
      await client.site('get', `/v1/operations?${requete}`).expect(422);
    }
  });

  it("lit le détail et la frise, jamais ceux d'un autre client", async () => {
    const detail = async (reference: string) =>
      conforme(schemaOperation, (await client.site('get', `/v1/operations/${reference}`).expect(200)).body);
    const achat = await detail('CE-10004');
    expect(achat).toMatchObject({ numeroMasque: '+243 •••• 412', coursApplique: '1', pourcentageFrais: '5', txid: null });
    expect(achat.etapes.map(({ statut }) => statut)).toEqual(['enAttentePaiement', 'enVerification']);
    expect(await detail('CE-10003')).toMatchObject({
      adresse: 'TAdresse',
      confirmations: 12,
      confirmationsRequises: 19,
      lienExplorateur: 'https://tronscan.org/#/transaction/abc123',
      reseau: { code: 'TRC20', nom: 'Tron (TRC20)' },
    });
    expect((await detail('CE-10002')).message).toBe('Merci');
    await client.site('get', '/v1/operations/CE-20001').expect(404);
    await client.site('get', '/v1/operations/CE-99999').expect(404);
    await navigateur(api.app)('get', '/v1/operations').expect(401);
  });
});
