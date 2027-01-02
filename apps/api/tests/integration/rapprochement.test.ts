import {
  DetailAchat,
  EvenementAudit,
  Fichier,
  LigneReleve,
  Operation,
  ReleveOperateur,
  Utilisateur,
} from '../../src/db/models';
import { schemaLitige } from '../../src/modules/litiges/litiges.schema';
import {
  schemaLignesReleve,
  schemaReleve,
  schemaReleves,
  schemaResumeRapprochement,
} from '../../src/modules/rapprochement/rapprochement.schema';
import { codeErreur, conforme, lireCorps, preparerApi, type Api } from './outils/base';
import { creerClient, type Client } from './outils/client';
import { creerEquipe, type Membre } from './outils/equipe';
import { ajouterCompte, attendu, creer, ouvrirOperations } from './outils/operations';

const HEURE_MS = 3_600_000;
const JOUR_MS = 24 * HEURE_MS;
/** Journée locale à UTC+2, terminée depuis `rang` jours. */
const journee = (rang: number) => {
  const dateJournee = new Date(Date.now() - (rang + 1) * JOUR_MS).toISOString().slice(0, 10);
  const debut = new Date(Date.parse(`${dateJournee}T00:00:00Z`) - 2 * HEURE_MS);
  return { dateJournee, debut, debutJournee: debut.toISOString() };
};

let api: Api;
let client: Client;
let finance: Membre;
let support: Membre;
let auditeur: Membre;
let idCompteMobileMoney: string;

beforeAll(async () => {
  api = await preparerApi('rapprochement');
  await ouvrirOperations(api);
  client = await creerClient(api, 'client@exemple.test');
  await Utilisateur.update({ niveauVerification: 2 }, { where: { idUtilisateur: client.idUtilisateur } });
  idCompteMobileMoney = await ajouterCompte(client);
  const equipe = await creerEquipe(api);
  finance = await equipe.inviter('fiston@exemple.test', 'finance', 'Fiston Kasongo');
  support = await equipe.inviter('esther@exemple.test', 'supportConformite', 'Esther Safari');
  auditeur = await equipe.inviter('olga@exemple.test', 'auditeur', 'Olga Mbuyi');
}, 180_000);
afterAll(() => api.fermer());

/** Achat de 52,5 USD payé à 9 h 15, heure locale, le jour donné. Il reste à valider si `estValide` est faux. */
const acheter = async (debut: Date, idTransactionMobileMoney: string, estValide = true) => {
  const { reference } = await creer(client, 'achats', {
    symbole: 'USDT',
    montantFiat: '50',
    idCompteMobileMoney,
    attendu: attendu('52.5', '50'),
  });
  const { idOperation } = await Operation.findOne({ where: { reference }, rejectOnEmpty: true });
  const dateDeclarationPaiement = new Date(debut.getTime() + 9.25 * HEURE_MS);
  await DetailAchat.update({ idTransactionMobileMoney, dateDeclarationPaiement }, { where: { idOperation } });
  const valider = () => Operation.update({ statut: 'termine', dateFin: new Date() }, { where: { idOperation } });
  if (estValide) await valider();
  return { reference, valider };
};
const fichier = (dateJournee: string, lignes: [string, string, string?][]) =>
  ['idTransaction;date;montant;numeroPayeur']
    .concat(lignes.map(([id, montant, heure = '09:15']) => `${id};${dateJournee} ${heure};${montant};+243970000412`))
    .join('\n');
const envoyer = (jour: ReturnType<typeof journee>, contenu: string, { site }: Membre = finance) => {
  const { dateJournee, debutJournee } = jour;
  const requete = new URLSearchParams({ idCompteMarchand: '1', dateJournee, debutJournee }).toString();
  return site('post', `/v1/rapprochements?${requete}`).set('Content-Type', 'text/csv').send(contenu);
};
const importer = async (jour: ReturnType<typeof journee>, lignes: [string, string, string?][]) =>
  conforme(schemaReleve, await lireCorps(envoyer(jour, fichier(jour.dateJournee, lignes)).expect(201)));
const lister = async (idReleve: string, vue = 'toutes') =>
  conforme(
    schemaLignesReleve,
    await lireCorps(finance.site('get', `/v1/rapprochements/${idReleve}/lignes?vue=${vue}`).expect(200)),
  ).donnees;
const agir = (idReleve: string, action: string, corps: object = {}) =>
  finance.site('post', `/v1/rapprochements/${idReleve}/${action}`, corps);

it('rapproche les paiements et ne clôture la journée que sans écart inexpliqué', async () => {
  const jour = journee(1);
  const { reference: trouve } = await acheter(jour.debut, 'MP0041');
  const { reference: autreMontant } = await acheter(jour.debut, 'MP0062');
  const { reference: absent } = await acheter(jour.debut, 'MP0099');
  const releve = await importer(jour, [
    ['MP0041', '52,50'],
    ['MP0058', '52,50', '09:17'],
    ['MP0062', '50'],
  ]);
  expect(releve).toMatchObject({
    compte: { numero: '+243990000210' },
    statut: 'importe',
    totalReleve: '155',
    nombreTransactions: 3,
    ordres: { nombre: 3, montant: '157.5' },
    rapproches: 1,
    ecarts: 3,
    importePar: { nom: 'Fiston Kasongo' },
  });
  const { idReleve } = releve;
  const lignes = await lister(idReleve);
  expect(lignes).toMatchObject([
    { idTransaction: 'MP0041', ordre: { reference: trouve }, etat: 'rapproche', cause: null },
    { idTransaction: 'MP0058', ordre: null, etat: 'ecart', cause: 'aucunOrdre' },
    { idTransaction: 'MP0062', ordre: { reference: autreMontant }, etat: 'ecart', cause: 'montantDifferent' },
    { idTransaction: null, ordre: { reference: absent }, etat: 'ecart', cause: 'absentDuReleve' },
  ]);
  expect(lignes[0]?.dateTransaction).toBe(new Date(jour.debut.getTime() + 9.25 * HEURE_MS).toISOString());
  expect(lignes[0]?.numeroPayeur).not.toBe('+243970000412');

  const [rapprochee, double, difference, manquante] = lignes.map(({ idLigneReleve }) => idLigneReleve);
  const litige = { motif: 'paiementDouble', description: 'Second paiement de la même commande.' };
  await agir(idReleve, `lignes/${double}/litige`, litige).expect(201);
  expect(codeErreur(await agir(idReleve, `lignes/${double}/litige`, litige).expect(409))).toBe('LITIGE_DEJA_OUVERT');
  const reference = (await lister(idReleve, 'ecarts'))[0]?.litige;
  const corps = await lireCorps(support.site('get', `/v1/litiges/${reference}`).expect(200));
  expect(conforme(schemaLitige, corps)).toMatchObject({ origine: 'rapprochement', montantEnJeu: '52.5', client: null });

  const refus = await agir(idReleve, 'cloture').expect(409);
  expect(codeErreur(refus)).toBe('ECARTS_A_EXPLIQUER');
  await agir(idReleve, `lignes/${rapprochee}/explication`, { commentaire: 'Inutile' }).expect(409);
  for (const ligne of [double, difference, manquante]) {
    await agir(idReleve, `lignes/${ligne}/explication`, { commentaire: "Vu avec l'opérateur" }).expect(200);
  }
  // Un relevé dont les écarts sont traités ne se remplace plus.
  expect(codeErreur(await envoyer(jour, fichier(jour.dateJournee, [])).expect(409))).toBe('RELEVE_EN_COURS');
  const clos = conforme(schemaReleve, await lireCorps(agir(idReleve, 'cloture').expect(200)));
  expect(clos).toMatchObject({ statut: 'cloture', ecarts: 0, expliques: 3, cloturePar: { nom: 'Fiston Kasongo' } });
  for (const action of ['cloture', 'comparaison']) {
    expect(codeErreur(await agir(idReleve, action).expect(409))).toBe('RELEVE_CLOTURE');
  }
  expect(await EvenementAudit.count({ where: { entite: 'relevesOperateurs', idEntite: idReleve } })).toBe(6);

  const { text } = await finance.site('get', `/v1/rapprochements/${idReleve}/export`).expect(200);
  expect(text).toContain('MP0058');
  expect(text).toContain(absent);
  expect(text).not.toContain('+243970000412');
});

it("retrouve un ordre validé après l'import, et un paiement du relevé de la veille", async () => {
  const [veille, jour] = [journee(3), journee(2)];
  const { reference, valider } = await acheter(jour.debut, 'MP0101', false);
  // Payé la veille à 23 h 58, déclaré après minuit : il figure dans le relevé de la veille.
  await acheter(jour.debut, 'MP0102');
  await importer(veille, [['MP0102', '52.5', '23:58']]);
  const { idReleve, ecarts } = await importer(jour, [['MP0101', '52.5']]);
  expect(ecarts).toBe(1);
  await valider();
  const apres = conforme(schemaReleve, await lireCorps(agir(idReleve, 'comparaison').expect(200)));
  expect(apres).toMatchObject({ rapproches: 1, ecarts: 0 });
  expect(await lister(idReleve)).toMatchObject([{ ordre: { reference }, etat: 'rapproche' }]);
  await agir(idReleve, 'cloture').expect(200);
});

it("remplace un import par un autre, et refuse la transaction d'un autre jour", async () => {
  const jour = journee(5);
  const premier = await importer(jour, [['MP0201', '10']]);
  const ancien = await ReleveOperateur.findByPk(premier.idReleve, { rejectOnEmpty: true });
  const second = await importer(jour, [
    ['MP0201', '10'],
    ['MP0202', '20'],
  ]);
  expect(second).toMatchObject({ idReleve: premier.idReleve, totalReleve: '30', nombreTransactions: 2 });
  expect(await LigneReleve.count({ where: { idReleve: premier.idReleve } })).toBe(2);
  expect((await Fichier.findByPk(ancien.idFichier))?.dateSuppressionPrevue).not.toBeNull();
  const autre = journee(6);
  const refus = await envoyer(autre, fichier(autre.dateJournee, [['MP0201', '10']])).expect(409);
  expect(codeErreur(refus)).toBe('TRANSACTION_DEJA_IMPORTEE');
});

it('refuse un fichier illisible, une journée en cours et un membre sans permission', async () => {
  const jour = journee(7);
  const illisible = await envoyer(jour, fichier(jour.dateJournee, [['MP0301', 'dix']])).expect(422);
  expect(illisible.body).toMatchObject({ erreur: { code: 'RELEVE_ILLISIBLE', details: { ligne: 2 } } });
  const { dateJournee, debutJournee } = jour;
  const adresse = `/v1/rapprochements?idCompteMarchand=1&dateJournee=${dateJournee}&debutJournee=${debutJournee}`;
  await finance.site('post', adresse, { texte: 'MP0301' }).expect(422);
  const decale = { ...jour, debutJournee: new Date(jour.debut.getTime() - JOUR_MS).toISOString() };
  expect(codeErreur(await envoyer(decale, fichier(dateJournee, [])).expect(422))).toBe('VALIDATION_ECHOUEE');
  for (const membre of [support, auditeur]) {
    await membre.site('get', '/v1/rapprochements').expect(403);
    await envoyer(jour, fichier(dateJournee, []), membre).expect(403);
  }

  // Une journée commencée il y a une heure, à UTC+x selon l'heure de l'essai.
  const debut = new Date(Date.now() - HEURE_MS);
  const proche = new Date(debut.getTime() + 12 * HEURE_MS).toISOString().slice(0, 10);
  const enCours = await importer({ dateJournee: proche, debut, debutJournee: debut.toISOString() }, []);
  expect(codeErreur(await agir(enCours.idReleve, 'cloture').expect(409))).toBe('JOURNEE_EN_COURS');

  const liste = await lireCorps(finance.site('get', '/v1/rapprochements?limite=1').expect(200));
  expect(conforme(schemaReleves, liste)).toMatchObject({ donnees: [{ idReleve: enCours.idReleve }] });
  const resume = conforme(
    schemaResumeRapprochement,
    await lireCorps(finance.site('get', '/v1/rapprochements/resume').expect(200)),
  );
  expect(resume).toMatchObject({ ecarts: 2, relevesOuverts: 3 });
});
