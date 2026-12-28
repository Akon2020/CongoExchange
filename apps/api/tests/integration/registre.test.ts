import { CompteRegistre, EcritureRegistre, SoldeCompte, TransactionRegistre } from '../../src/db/models';
import type { LigneRegistre, RefCompte } from '../../src/modules/registre/registre.service';
import { preparerApi, type Api } from './outils/base';
import { creerClient, type Client } from './outils/client';

const USDT = '1';
const BTC = '2';

let api: Api;
let client: Client;
beforeAll(async () => {
  api = await preparerApi('registre');
  client = await creerClient(api, 'registre@exemple.test');
}, 120_000);
afterAll(() => api.fermer());

const reserve = (idCrypto = USDT): RefCompte => ({ type: 'reserveCrypto', idCrypto });
const frais: RefCompte = { type: 'revenusFrais', idCrypto: USDT };
const disponible = (idCrypto = USDT, idUtilisateur = client.idUtilisateur): RefCompte => ({
  type: 'clientDisponible',
  idUtilisateur,
  idCrypto,
});
const bloque = (): RefCompte => ({ type: 'clientBloque', idUtilisateur: client.idUtilisateur, idCrypto: USDT });
const debit = (compte: RefCompte, montant: string): LigneRegistre => ({ compte, sens: 'debit', montant });
const credit = (compte: RefCompte, montant: string): LigneRegistre => ({ compte, sens: 'credit', montant });

const ecrire = (...lignes: LigneRegistre[]) =>
  api.contexte.sequelize.transaction((transaction) =>
    api.contexte.registre.enregistrer({ libelle: 'Essai', lignes }, transaction),
  );
const soldes = () => api.contexte.registre.lireSoldesClient(client.idUtilisateur);
const compter = () => Promise.all([TransactionRegistre.count(), EcritureRegistre.count()]);
const sansAnomalie = { comptesEnEcart: [], comptesNegatifs: [], transactionsDesequilibrees: [] };

it('crédite un client, garde les frais et tient les soldes à jour', async () => {
  await ecrire(debit(reserve(), '100.5'), credit(disponible(), '100'), credit(frais, '0.5'));
  await ecrire(debit(disponible(), '30'), credit(bloque(), '30'));
  expect(await soldes()).toEqual([{ symbole: 'USDT', disponible: '70', enAttente: '30' }]);

  const compte = await CompteRegistre.findOne({ where: { type: 'reserveCrypto' }, rejectOnEmpty: true });
  const solde = await SoldeCompte.findByPk(compte.idCompteRegistre, { rejectOnEmpty: true });
  expect(Number(solde.solde)).toBe(-100.5);
  expect(solde.version).toBe(1);
  expect(await api.contexte.registre.controler()).toEqual(sansAnomalie);
});

it.each<[string, () => LigneRegistre[]]>([
  ['déséquilibré', () => [debit(reserve(), '10'), credit(disponible(), '9.999999999999999999')]],
  ['à une seule ligne', () => [credit(disponible(), '10')]],
  ['vide', () => []],
  ['équilibré en mélangeant deux cryptos', () => [debit(reserve(BTC), '10'), credit(disponible(), '10')]],
  ['à montant nul', () => [debit(reserve(), '0'), credit(disponible(), '0')]],
  ['à montant négatif', () => [debit(reserve(), '-5'), credit(disponible(), '-5')]],
  ['trop précis', () => [debit(reserve(), '0.0000000000000000001'), credit(disponible(), '0.0000000000000000001')]],
])('refuse un mouvement %s, sans rien écrire', async (_cas, lignes) => {
  const avant = await compter();
  await expect(ecrire(...lignes())).rejects.toThrow(/Mouvement non équilibré|Montant refusé/);
  expect(await compter()).toEqual(avant);
});

it('refuse de dépasser le solde disponible, sans rien écrire', async () => {
  const avant = await compter();
  await expect(ecrire(debit(disponible(), '70.000000000000000001'), credit(bloque(), '70.000000000000000001')))
    .rejects.toMatchObject({ statut: 409, code: 'SOLDE_INSUFFISANT' });
  expect(await compter()).toEqual(avant);
  expect(await soldes()).toEqual([{ symbole: 'USDT', disponible: '70', enAttente: '30' }]);
});

it("annule tout si l'opération échoue après l'écriture", async () => {
  const avant = await compter();
  const operation = api.contexte.sequelize.transaction(async (transaction) => {
    const lignes = [debit(reserve(), '5'), credit(disponible(), '5')];
    await api.contexte.registre.enregistrer({ libelle: 'Essai', lignes }, transaction);
    throw new Error('panne');
  });
  await expect(operation).rejects.toThrow('panne');
  expect(await compter()).toEqual(avant);
  expect(await soldes()).toEqual([{ symbole: 'USDT', disponible: '70', enAttente: '30' }]);
});

it('ne dépense jamais deux fois le même solde quand les demandes arrivent ensemble', async () => {
  const resultats = await Promise.allSettled(
    Array.from({ length: 10 }, () => ecrire(debit(disponible(), '20'), credit(bloque(), '20'))),
  );
  expect(resultats.filter(({ status }) => status === 'fulfilled')).toHaveLength(3);
  for (const resultat of resultats) {
    if (resultat.status === 'rejected') expect(resultat.reason).toMatchObject({ code: 'SOLDE_INSUFFISANT' });
  }
  expect(await soldes()).toEqual([{ symbole: 'USDT', disponible: '10', enAttente: '90' }]);
  expect(await api.contexte.registre.controler()).toEqual(sansAnomalie);
});

it("n'ouvre qu'un compte quand plusieurs premières écritures arrivent ensemble", async () => {
  // Plusieurs tours, avec les lignes dans les deux sens : un interblocage ne se produit pas à chaque essai.
  for (const idCrypto of [BTC, '3', '4', '5', '6']) {
    await Promise.all(
      Array.from({ length: 8 }, (_, i) => {
        const lignes = [debit(reserve(idCrypto), '1'), credit(disponible(idCrypto), '1')];
        return ecrire(...(i % 2 ? lignes : lignes.reverse()));
      }),
    );
    expect(await CompteRegistre.count({ where: { idCrypto } })).toBe(2);
  }
  expect(await soldes()).toContainEqual({ symbole: 'BTC', disponible: '8', enAttente: '0' });
  expect(await api.contexte.registre.controler()).toEqual(sansAnomalie);
});

it('sépare les gains de parrainage des cryptos', async () => {
  const { registre } = api.contexte;
  expect(await registre.lireGainsParrainage(client.idUtilisateur, 'USD')).toBe('0');
  await ecrire(
    debit({ type: 'compensation', codeDevise: 'USD' }, '4.15'),
    credit({ type: 'clientParrainage', idUtilisateur: client.idUtilisateur, codeDevise: 'USD' }, '4.15'),
  );
  expect(await registre.lireGainsParrainage(client.idUtilisateur, 'USD')).toBe('4.15');
  expect(await soldes()).toHaveLength(6);
});

it('signale un solde modifié à la main, un compte négatif et une transaction déséquilibrée', async () => {
  const { registre, tachesPlanifiees } = api.contexte;
  expect(await tachesPlanifiees.executer('registre.verifierSoldes')).toBe('reussie');

  const compte = await CompteRegistre.findOne({
    where: { type: 'clientDisponible', idCrypto: USDT },
    rejectOnEmpty: true,
  });
  const { idCompteRegistre } = compte;
  await SoldeCompte.update({ solde: '-1' }, { where: { idCompteRegistre } });
  const { idTransactionRegistre } = await TransactionRegistre.create({ libelle: 'Écriture isolée' });
  await EcritureRegistre.create({ idTransactionRegistre, idCompteRegistre, sens: 'credit', montant: '1' });

  expect(await registre.controler()).toEqual({
    comptesEnEcart: [idCompteRegistre],
    comptesNegatifs: [idCompteRegistre],
    transactionsDesequilibrees: [idTransactionRegistre],
  });
  expect(await tachesPlanifiees.executer('registre.verifierSoldes')).toBe('echouee');
});
