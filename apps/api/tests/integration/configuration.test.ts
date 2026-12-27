import {
  EvenementAudit,
  ModificationParametre,
  Parametre,
  TauxChange,
  VersionApplication,
} from '../../src/db/models';
import {
  schemaConfigurationPublique,
  schemaCryptos,
  schemaCryptosGestion,
  schemaDevises,
  schemaDevisesGestion,
  schemaEssai,
  schemaModele,
  schemaModeles,
  schemaModification,
  schemaModifications,
  schemaModificationsCreees,
  schemaNiveaux,
  schemaNiveauxGestion,
  schemaOperateurs,
  schemaParametres,
  schemaPays,
  schemaPaysGestion,
  schemaReseaux,
} from '../../src/modules/configuration/configuration.schema';
import { codeErreur, conforme, navigateur, preparerApi, type Api } from './outils/base';
import { creerEquipe, type Membre } from './outils/equipe';

const RACINE = '/v1/configuration';
const ADRESSE_1 = 'TVTRwQEYkx8z3nDheoZN5WeGXMXN7WXYyM';
const ADRESSE_2 = 'TNFRhK1KvgtVQZ8gUWqEQfPQi3jQEejhUj';

let api: Api;
let admin: Membre;
let finance: Membre;
let marketing: Membre;
let technique: Membre;
let auditeur: Membre;

const parametre = (cle: string, valeur: unknown) => ({ entite: 'parametres', cle, valeur });
const envoyer = (membre: Membre, corps: object) =>
  membre.site('post', `${RACINE}/modifications`, { motif: 'Essai de configuration', ...corps });

async function demander(membre: Membre, ...modifications: object[]) {
  const reponse = await envoyer(membre, { modifications }).expect(201);
  return conforme(schemaModificationsCreees, reponse.body).donnees;
}
async function demanderUne(membre: Membre, modification: object) {
  const [creee] = await demander(membre, modification);
  if (!creee) throw new Error('Aucune demande créée');
  return creee;
}
async function creer(membre: Membre, entite: string, valeurs: object) {
  const reponse = await envoyer(membre, { creations: [{ entite, valeurs }] }).expect(201);
  const [creee] = conforme(schemaModificationsCreees, reponse.body).donnees;
  if (!creee) throw new Error('Aucune demande créée');
  return creee;
}
const decider = (membre: Membre, id: string, decision: string, corps?: object) =>
  membre.site('post', `${RACINE}/modifications/${id}/${decision}`, corps);
async function approuver(membre: Membre, { idModification }: { idModification: string }) {
  const reponse = await decider(membre, idModification, 'approbation').expect(200);
  return conforme(schemaModification, reponse.body);
}
/** Crée ou modifie avec l'accord d'une seconde personne, et renvoie l'identifiant de la ligne. */
async function appliquer(demande: Promise<{ idModification: string }>) {
  const { idEntite } = await approuver(finance, await demande);
  return idEntite ?? '';
}
const enBase = async (cle: string) => (await Parametre.findOne({ where: { cle }, rejectOnEmpty: true })).valeur;
const lirePublic = async (chemin: string) => (await navigateur(api.app)('get', chemin).expect(200)).body as unknown;

beforeAll(async () => {
  api = await preparerApi('configuration');
  const equipe = await creerEquipe(api);
  admin = equipe.admin;
  finance = await equipe.inviter('finance@exemple.test', 'finance', 'Fiston Kasongo');
  marketing = await equipe.inviter('marketing@exemple.test', 'marketingContenu', 'Nadia Mwamba');
  technique = await equipe.inviter('technique@exemple.test', 'technique', 'Olivier Mushagalusa');
  auditeur = await equipe.inviter('auditeur@exemple.test', 'auditeur', 'Grace Ilunga');
}, 120_000);
afterAll(() => api.fermer());

describe('lecture', () => {
  it('sert aux clients les réglages publics seulement', async () => {
    const { parametres, versionsMobiles } = conforme(schemaConfigurationPublique, await lirePublic('/v1/config/public'));
    expect(parametres).toMatchObject({ 'frais.achat.pourcentage': '5', 'maintenance.active': false });
    expect(parametres).not.toHaveProperty(['retraits.seuilSuperAdmin']);
    expect(versionsMobiles).toEqual({ android: null, ios: null });

    const pays = conforme(schemaPays, await lirePublic('/v1/pays')).donnees;
    expect(pays).toHaveLength(17);
    expect(pays[0]).toMatchObject({ codeIso2: 'cd', codeDevise: 'CDF' });
    expect(pays[0]?.operateurs.map(({ code }) => code)).toEqual(['airtel', 'mpesa', 'orange']);

    const devises = conforme(schemaDevises, await lirePublic('/v1/devises')).donnees;
    expect(devises.find(({ code }) => code === 'CDF')?.unitesParUsd).toBe('2400');
    expect(devises.find(({ code }) => code === 'NGN')?.unitesParUsd).toBeNull();

    const cryptos = conforme(schemaCryptos, await lirePublic('/v1/cryptos')).donnees;
    expect(cryptos[0]?.reseaux).toMatchObject([
      { code: 'TRC20', confirmationsRequises: 19, depotMinimum: '10', fraisRetraitReseau: '1', estActif: true },
      { code: 'BEP20', fraisRetraitReseau: '0.5', estActif: false },
    ]);
    const niveaux = conforme(schemaNiveaux, await lirePublic('/v1/niveaux-verification')).donnees;
    expect(niveaux.map((n) => n.plafondRetraitJourUsdt)).toEqual(['0', '1000', '5000']);
  });

  it('ajoute la dernière version mobile publiée', async () => {
    await VersionApplication.bulkCreate([
      { application: 'android', numeroVersion: '1.9.0', dateDeploiement: new Date('2026-12-01') },
      { application: 'android', numeroVersion: '2.0.1', notes: 'Corrections', dateDeploiement: new Date('2026-12-20') },
      { application: 'android', numeroVersion: '2.1.0', statut: 'annulee', dateDeploiement: new Date('2026-12-21') },
    ]);
    const { versionsMobiles } = conforme(schemaConfigurationPublique, await lirePublic('/v1/config/public'));
    expect(versionsMobiles).toEqual({ android: { numeroVersion: '2.0.1', notes: 'Corrections' }, ios: null });
  });

  it('sert au back-office tous les réglages, selon le contrat', async () => {
    const lire = async (membre: Membre, chemin: string) =>
      (await membre.site('get', `${RACINE}/${chemin}`).expect(200)).body as unknown;
    const { donnees } = conforme(schemaParametres, await lire(auditeur, 'parametres'));
    expect(donnees.find(({ cle }) => cle === 'limites.achat.maximum')).toMatchObject({
      valeur: '1000',
      section: 'reglesLimites',
      description: "Au-delà, l'ordre est refusé.",
      estSensible: true,
    });
    conforme(schemaDevisesGestion, await lire(auditeur, 'devises'));
    conforme(schemaOperateurs, await lire(auditeur, 'operateurs'));
    conforme(schemaReseaux, await lire(auditeur, 'reseaux'));
    conforme(schemaNiveauxGestion, await lire(auditeur, 'niveaux-verification'));
    conforme(schemaModeles, await lire(auditeur, 'modeles-messages'));
    conforme(schemaPaysGestion, await lire(auditeur, 'pays'));
    conforme(schemaCryptosGestion, await lire(auditeur, 'cryptos'));
    await navigateur(api.app, 'backoffice')('get', `${RACINE}/parametres`).expect(401);
  });
});

describe('réglage simple', () => {
  it("s'applique aussitôt, se lit sans attendre la fin du cache et se trace", async () => {
    await lirePublic('/v1/config/public');
    const modification = await demanderUne(technique, parametre('assistance.horaires', '9 h à 18 h'));
    expect(modification).toMatchObject({
      statut: 'appliquee',
      section: 'parametresGeneraux',
      avant: { valeur: '8 h à 20 h' },
      apres: { valeur: '9 h à 18 h' },
      demandeur: { nom: 'Olivier Mushagalusa' },
      approbateur: null,
      estRestaurable: true,
    });
    const { parametres } = conforme(schemaConfigurationPublique, await lirePublic('/v1/config/public'));
    expect(parametres['assistance.horaires']).toBe('9 h à 18 h');
    const ligne = await Parametre.findOne({ where: { cle: 'assistance.horaires' }, rejectOnEmpty: true });
    expect(ligne).toMatchObject({ version: 2, idMembreModificateur: technique.idMembre });
    const trace = await EvenementAudit.findOne({ order: [['idEvenementAudit', 'DESC']], rejectOnEmpty: true });
    expect(trace).toMatchObject({
      action: 'configuration.modificationAppliquee',
      idMembre: technique.idMembre,
      motif: 'Essai de configuration',
    });
  });

  it("accepte une plage de maintenance, puis l'efface", async () => {
    const debut = '2026-12-28T02:00:00.000Z';
    const fin = '2026-12-28T04:00:00.000Z';
    const inverse = await envoyer(technique, {
      modifications: [parametre('maintenance.debut', fin), parametre('maintenance.fin', debut)],
    });
    expect(codeErreur(inverse)).toBe('VALIDATION_ECHOUEE');
    expect(await enBase('maintenance.debut')).toBeNull();

    await demander(technique, parametre('maintenance.debut', debut), parametre('maintenance.fin', fin));
    expect(await enBase('maintenance.fin')).toBe(fin);
    await demander(technique, parametre('maintenance.debut', null), parametre('maintenance.fin', null));
    expect(await enBase('maintenance.fin')).toBeNull();
  });

  it('refuse une valeur identique, invalide ou inconnue, sans rien appliquer', async () => {
    const essai = async (...modifications: object[]) => {
      const reponse = await envoyer(admin, { modifications });
      return `${reponse.status} ${codeErreur(reponse)}`;
    };
    expect(await essai(parametre('connexion.essaisMaximum', 3))).toBe('409 AUCUN_CHANGEMENT');
    expect(await essai(parametre('parrainage.minimumRetrait', '0.1'))).toBe('409 AUCUN_CHANGEMENT');
    expect(await essai(parametre('connexion.essaisMaximum', '4'))).toBe('422 VALIDATION_ECHOUEE');
    expect(await essai(parametre('inconnu', 1))).toBe('422 VALIDATION_ECHOUEE');
    expect(await essai(parametre('affichage.deviseDefaut', 'ZZZ'))).toBe('422 VALIDATION_ECHOUEE');
    expect(
      await essai(parametre('connexion.essaisMaximum', 4), parametre('connexion.dureeBlocageMinutes', 0)),
    ).toBe('422 VALIDATION_ECHOUEE');
    expect(
      await essai(parametre('connexion.essaisMaximum', 4), parametre('connexion.essaisMaximum', 5)),
    ).toBe('422 VALIDATION_ECHOUEE');
    expect(await enBase('connexion.essaisMaximum')).toBe(3);
  });
});

describe('réglage sensible', () => {
  it("ne s'applique qu'après l'approbation d'une autre personne", async () => {
    const demande = await demanderUne(finance, parametre('frais.achat.pourcentage', '4.50'));
    expect(demande).toMatchObject({ statut: 'enAttente', apres: { valeur: '4.5' }, estRestaurable: false });
    expect(await enBase('frais.achat.pourcentage')).toBe('5');

    const seconde = await envoyer(admin, { modifications: [parametre('frais.achat.pourcentage', '6')] });
    expect(codeErreur(seconde)).toBe('MODIFICATION_EN_ATTENTE');
    const soi = await decider(finance, demande.idModification, 'approbation').expect(403);
    expect(codeErreur(soi)).toBe('APPROBATION_PAR_LE_DEMANDEUR');
    await decider(technique, demande.idModification, 'approbation').expect(403);
    await decider(auditeur, demande.idModification, 'approbation').expect(403);
    expect(await enBase('frais.achat.pourcentage')).toBe('5');

    expect(await approuver(admin, demande)).toMatchObject({
      statut: 'appliquee',
      approbateur: { nom: 'Jonas Kabila' },
    });
    expect(await enBase('frais.achat.pourcentage')).toBe('4.5');
    const rejeu = await decider(admin, demande.idModification, 'approbation').expect(409);
    expect(codeErreur(rejeu)).toBe('STATUT_INCOMPATIBLE');
  });

  it("n'est appliqué qu'une fois par deux approbations simultanées", async () => {
    const demande = await demanderUne(finance, parametre('limites.vente.minimum', '6'));
    const reponses = await Promise.all([1, 2, 3].map(() => decider(admin, demande.idModification, 'approbation')));
    expect(reponses.map(({ status }) => status).sort()).toEqual([200, 409, 409]);
    const ligne = await Parametre.findOne({ where: { cle: 'limites.vente.minimum' }, rejectOnEmpty: true });
    expect(ligne.version).toBe(2);
  });

  it('peut être refusé avec un motif, ou retiré par son demandeur', async () => {
    const refusee = await demanderUne(finance, parametre('limites.achat.maximum', '2000'));
    await decider(admin, refusee.idModification, 'refus', {}).expect(422);
    const reponse = await decider(admin, refusee.idModification, 'refus', { motif: 'Trop élevé' }).expect(200);
    expect(conforme(schemaModification, reponse.body)).toMatchObject({ statut: 'refusee', motifRefus: 'Trop élevé' });

    const retiree = await demanderUne(finance, parametre('limites.achat.maximum', '1500'));
    const autre = await decider(admin, retiree.idModification, 'annulation').expect(403);
    expect(codeErreur(autre)).toBe('ACTION_RESERVEE_AU_DEMANDEUR');
    await decider(finance, retiree.idModification, 'annulation').expect(200);
    await decider(admin, retiree.idModification, 'approbation').expect(409);
    expect(await enBase('limites.achat.maximum')).toBe('1000');
  });

  it("contrôle de nouveau les règles au moment d'approuver", async () => {
    const minimum = await demanderUne(finance, parametre('limites.achat.minimum', '900'));
    const maximum = await demanderUne(finance, parametre('limites.achat.maximum', '500'));
    await approuver(admin, minimum);
    const reponse = await decider(admin, maximum.idModification, 'approbation').expect(422);
    expect(codeErreur(reponse)).toBe('VALIDATION_ECHOUEE');
    await decider(finance, maximum.idModification, 'annulation').expect(200);

    const depassee = await demanderUne(finance, parametre('frais.vente.pourcentage', '2'));
    await Parametre.update({ valeur: '3.5' }, { where: { cle: 'frais.vente.pourcentage' } });
    expect(codeErreur(await decider(admin, depassee.idModification, 'approbation'))).toBe('VALEUR_CHANGEE');
    await decider(finance, depassee.idModification, 'annulation').expect(200);
  });

  it("se restaure par une nouvelle demande, soumise à la même règle", async () => {
    const demande = await demanderUne(finance, parametre('frais.envoi.pourcentage', '3'));
    const tot = await decider(finance, demande.idModification, 'restauration', { motif: 'Retour' }).expect(409);
    expect(codeErreur(tot)).toBe('RESTAURATION_IMPOSSIBLE');
    await approuver(admin, demande);
    const reponse = await decider(admin, demande.idModification, 'restauration', { motif: 'Retour' }).expect(201);
    const [retour] = conforme(schemaModificationsCreees, reponse.body).donnees;
    expect(retour).toMatchObject({
      statut: 'enAttente',
      apres: { valeur: '2' },
      idModificationRestauree: demande.idModification,
    });
    await appliquer(Promise.resolve({ idModification: retour?.idModification ?? '' }));
    expect(await enBase('frais.envoi.pourcentage')).toBe('2');
  });
});

describe('permissions', () => {
  it.each([
    ['technique', () => technique, parametre('frais.achat.pourcentage', '1')],
    ['marketing', () => marketing, parametre('maintenance.active', true)],
    ['finance', () => finance, parametre('maintenance.active', true)],
    ['auditeur', () => auditeur, parametre('maintenance.active', true)],
    ['finance', () => finance, { entite: 'pays', idEntite: '1', valeurs: { estActif: false } }],
    ['technique', () => technique, { entite: 'devises', idEntite: '2', valeurs: { unitesParUsd: '1' } }],
  ])('%s ne modifie pas un réglage hors de son rôle', async (_role, membre, modification) => {
    expect(codeErreur(await envoyer(membre(), { modifications: [modification] }).expect(403))).toBe('PERMISSION_REFUSEE');
  });

  it('laisse le marketing régler le parrainage', async () => {
    const demande = await demanderUne(marketing, parametre('parrainage.gainParInscription', '0.10'));
    expect(demande).toMatchObject({ section: 'parrainage', statut: 'enAttente' });
    await approuver(finance, demande);
  });
});

describe('référentiels', () => {
  it("garde l'historique des taux de change", async () => {
    const demande = await demanderUne(finance, { entite: 'devises', idEntite: '2', valeurs: { unitesParUsd: '2850.5' } });
    expect(demande).toMatchObject({ section: 'tauxFrais', avant: { unitesParUsd: '2400' }, parametre: null });
    await approuver(admin, demande);
    expect(await TauxChange.count({ where: { idDevise: '2' } })).toBe(2);
    const { donnees } = conforme(schemaDevisesGestion, (await admin.site('get', `${RACINE}/devises`)).body);
    expect(donnees.find(({ code }) => code === 'CDF')).toMatchObject({ unitesParUsd: '2850.5', auteur: 'Fiston Kasongo' });

    const premier = await demanderUne(finance, { entite: 'devises', idEntite: '6', valeurs: { unitesParUsd: '1500' } });
    expect(await approuver(admin, premier)).toMatchObject({ avant: { unitesParUsd: null }, estRestaurable: false });
    const dollar = { entite: 'devises', idEntite: '1', valeurs: { unitesParUsd: '2' } };
    await envoyer(finance, { modifications: [dollar] }).expect(422);
  });

  it('ouvre un opérateur dans un pays et ferme un pays', async () => {
    const idOperateur = await appliquer(
      creer(admin, 'operateursMobileMoney', { code: 'tmoney', nom: 'T-Money', couleurMarque: '#FFD100' }),
    );
    const valeurs = { idPays: '16', idOperateur, montantMinimum: '1', montantMaximum: '500.00' };
    const idEntite = await appliquer(creer(admin, 'operateursPays', valeurs));
    const doublon = await envoyer(admin, { creations: [{ entite: 'operateursPays', valeurs }] }).expect(409);
    expect(codeErreur(doublon)).toBe('ELEMENT_EXISTANT');
    const inconnu = { entite: 'operateursPays', valeurs: { ...valeurs, idPays: '999' } };
    await envoyer(admin, { creations: [inconnu] }).expect(422);

    const togo = async () =>
      conforme(schemaPays, await lirePublic('/v1/pays')).donnees.find(({ codeIso2 }) => codeIso2 === 'tg');
    expect((await togo())?.operateurs).toEqual([]);
    const ouvrir = { entite: 'operateursPays', idEntite, valeurs: { estActif: true, montantMinimum: '2' } };
    await approuver(finance, await demanderUne(admin, ouvrir));
    expect((await togo())?.operateurs).toMatchObject([{ code: 'tmoney', montantMinimum: '2', montantMaximum: '500' }]);
    const inverse = { entite: 'operateursPays', idEntite, valeurs: { montantMinimum: '501' } };
    await envoyer(admin, { modifications: [inverse] }).expect(422);

    const fermer = { entite: 'pays', idEntite: '16', valeurs: { estActif: false, inscriptionsOuvertes: true } };
    const demande = await demanderUne(admin, fermer);
    expect(demande).toMatchObject({ libelle: 'Togo', apres: { estActif: false } });
    expect(demande.apres).not.toHaveProperty('inscriptionsOuvertes');
    await approuver(finance, demande);
    expect(await togo()).toBeUndefined();
  });

  it('remplace le compte marchand en service et masque son titulaire dans le journal', async () => {
    const compte = (numero: string) => ({ idOperateurPays: '1', numero, nomTitulaire: 'Fold Company', seuilAlerte: null });
    await envoyer(finance, { creations: [{ entite: 'comptesMarchands', valeurs: compte('+243990000210') }] }).expect(403);
    const ancien = await appliquer(creer(admin, 'comptesMarchands', compte('+243990000210')));
    const demande = await creer(admin, 'comptesMarchands', compte('+243990000211'));
    expect(demande.libelle).toBe('Airtel Money · Congo (RDC) · +243990000211');
    await approuver(finance, demande);
    const trace = await EvenementAudit.findOne({ order: [['idEvenementAudit', 'DESC']], rejectOnEmpty: true });
    expect(trace).toMatchObject({
      action: 'configuration.modificationApprouvee',
      idMembre: finance.idMembre,
      idMembreApprobateur: finance.idMembre,
      valeurAvant: null,
      valeurApres: { nomTitulaire: '•••', remplace: [ancien] },
    });

    const lire = async (membre: Membre) =>
      conforme(schemaPaysGestion, (await membre.site('get', `${RACINE}/pays`)).body).donnees[0]?.operateurs[0];
    expect((await lire(admin))?.comptesMarchands).toMatchObject([
      { numero: '+243990000210', estActif: false },
      { numero: '+243990000211', estActif: true },
    ]);
    expect((await lire(technique))?.comptesMarchands).toBeNull();
    const publics = JSON.stringify(await lirePublic('/v1/pays'));
    expect(publics).not.toContain('24399');
    const visibles = async (membre: Membre) =>
      conforme(schemaModifications, (await membre.site('get', `${RACINE}/modifications?limite=100`)).body)
        .donnees.filter(({ section }) => section === 'moyensPaiement').length;
    expect(await visibles(finance)).toBe(2);
    expect(await visibles(technique)).toBe(0);
  });

  it("n'ouvre un réseau qu'avec une adresse de réserve active et testée", async () => {
    const reserve = (adresse: string, idCryptoReseau = '1') => ({ idCryptoReseau, adresse, libelle: 'Réserve' });
    const mauvaise = { entite: 'adressesReserve', valeurs: reserve(ADRESSE_1.replace('w', 'W')) };
    await envoyer(admin, { creations: [mauvaise] }).expect(422);

    const activer = (idEntite: string, estActive = true) => ({
      entite: 'adressesReserve',
      idEntite,
      valeurs: { estActive },
    });
    const attester = (membre: Membre, id: string) =>
      membre.site('post', `${RACINE}/adresses-reserve/${id}/verification`);
    const premiere = await appliquer(creer(admin, 'adressesReserve', reserve(ADRESSE_1)));
    const seconde = await appliquer(creer(admin, 'adressesReserve', reserve(ADRESSE_2)));
    const nonTestee = await envoyer(admin, { modifications: [activer(premiere)] }).expect(409);
    expect(codeErreur(nonTestee)).toBe('ADRESSE_NON_TESTEE');
    await attester(finance, premiere).expect(403);
    for (const id of [premiere, seconde]) {
      await attester(admin, id).expect(204);
      await appliquer(demanderUne(admin, activer(id)));
    }
    const enService = await envoyer(admin, { modifications: [activer(seconde, false)] }).expect(409);
    expect(codeErreur(enService)).toBe('ADRESSE_EN_SERVICE');

    const { donnees } = conforme(schemaCryptosGestion, (await admin.site('get', `${RACINE}/cryptos`)).body);
    expect(donnees[0]?.reseaux[0]?.adressesReserve).toMatchObject([
      { adresse: ADRESSE_1, estActive: false },
      { adresse: ADRESSE_2, estActive: true },
    ]);
    const bep20 = { entite: 'cryptoReseaux', idEntite: '2', valeurs: { estActif: true } };
    const sansAdresse = await envoyer(admin, { modifications: [bep20] }).expect(409);
    expect(codeErreur(sansAdresse)).toBe('ADRESSE_RESERVE_REQUISE');
  });

  it('ajoute une crypto fermée, un réseau et leur lien', async () => {
    const idCrypto = await appliquer(creer(admin, 'cryptomonnaies', { symbole: 'USDC', nom: 'USD Coin', decimales: 6 }));
    const idReseau = await appliquer(creer(admin, 'reseaux', { code: 'ERC20', nom: 'Ethereum (ERC20)' }));
    await appliquer(
      creer(admin, 'cryptoReseaux', {
        idCrypto,
        idReseau,
        confirmationsRequises: 12,
        depotMinimum: '10',
        fraisRetraitReseau: '2.5',
      }),
    );
    const symboles = async () =>
      conforme(schemaCryptos, await lirePublic('/v1/cryptos')).donnees.map(({ symbole }) => symbole);
    expect(await symboles()).not.toContain('USDC');
    await appliquer(demanderUne(admin, { entite: 'cryptomonnaies', idEntite: idCrypto, valeurs: { achatActif: true } }));
    expect(await symboles()).toContain('USDC');
  });

  it('change les plafonds, et rien pour une ligne inconnue', async () => {
    const plafond = (idEntite: string) => ({
      entite: 'niveauxVerification',
      idEntite,
      valeurs: { plafondAchatJourUsd: '150', plafondRetraitJourUsdt: '0' },
    });
    const demande = await demanderUne(finance, plafond('1'));
    expect(demande).toMatchObject({ apres: { plafondAchatJourUsd: '150' }, avant: { plafondAchatJourUsd: '100' } });
    await approuver(admin, demande);
    const { donnees } = conforme(schemaNiveaux, await lirePublic('/v1/niveaux-verification'));
    expect(donnees[0]?.plafondAchatJourUsd).toBe('150');
    await envoyer(finance, { modifications: [plafond('99')] }).expect(404);
  });
});

describe('historique', () => {
  it('se filtre par statut et se lit page par page', async () => {
    const attente = await demanderUne(finance, parametre('retraits.seuilSuperAdmin', '900'));
    const lister = async (requete: string) =>
      conforme(schemaModifications, (await admin.site('get', `${RACINE}/modifications${requete}`).expect(200)).body);
    const enAttente = await lister('?statut=enAttente');
    expect(enAttente.donnees.map(({ idModification }) => idModification)).toEqual([attente.idModification]);
    const premiere = await lister('?limite=2');
    expect(premiere.donnees).toHaveLength(2);
    const suite = await lister(`?limite=2&curseur=${premiere.curseurSuivant}`);
    expect(Number(suite.donnees[0]?.idModification)).toBeLessThan(Number(premiere.donnees[1]?.idModification));
    await admin.site('get', `${RACINE}/modifications?statut=autre`).expect(422);
  });

  it('interdit en base une approbation par le demandeur, et garde un journal intact', async () => {
    const [ligne] = await ModificationParametre.findAll({ where: { statut: 'enAttente' } });
    await expect(ligne?.update({ idMembreApprobateur: ligne.idMembreDemandeur })).rejects.toThrow();
    expect(await api.contexte.audit.verifierChaine()).toMatchObject({ estIntacte: true });
  });
});

describe('modèles de messages', () => {
  const lister = async () =>
    conforme(schemaModeles, (await marketing.site('get', `${RACINE}/modeles-messages`).expect(200)).body).donnees;
  const trouver = async (code: string) => {
    const modele = (await lister()).find((candidat) => candidat.code === code && candidat.langue === 'fr');
    if (!modele) throw new Error(`Modèle absent : ${code}`);
    return modele;
  };

  it('se modifie aussitôt, avec les seules variables prévues', async () => {
    const { idModeleMessage, variables } = await trouver('codeVerification');
    expect(variables.map(({ nom }) => nom)).toEqual(['prenom', 'code', 'minutes']);
    const chemin = `${RACINE}/modeles-messages/${idModeleMessage}`;
    const modifier = (membre: Membre, contenu: string, objet: string | null = 'Votre code') =>
      membre.site('put', chemin, { objet, contenu });
    await modifier(finance, 'Code {{code}}').expect(403);
    await modifier(marketing, 'Code {{code}} {{solde}}').expect(422);
    await modifier(marketing, 'Bonjour {{prenom}}').expect(422);
    await modifier(marketing, 'Code {{code}}', null).expect(422);
    const reponse = await modifier(marketing, 'Bonjour {{prenom}}, code {{code}}.').expect(200);
    expect(conforme(schemaModele, reponse.body)).toMatchObject({ objet: 'Votre code' });
    const trace = await EvenementAudit.findOne({ order: [['idEvenementAudit', 'DESC']], rejectOnEmpty: true });
    expect(trace).toMatchObject({ action: 'configuration.modeleModifie', idMembre: marketing.idMembre });
  });

  it("envoie un essai au membre connecté, sans changer le modèle", async () => {
    const { idModeleMessage, objet } = await trouver('achatTermine');
    const essayer = (id: string, titre: string | null) =>
      marketing.site('post', `${RACINE}/modeles-messages/${id}/essai`, { objet: titre, contenu: 'Bonjour {{prenom}}' });
    const reponse = await essayer(idModeleMessage, 'Reçu {{reference}}').expect(200);
    expect(conforme(schemaEssai, reponse.body)).toEqual({ emailEnvoye: true });
    expect(await api.dernierEmail('marketing@exemple.test')).toMatchObject({
      objet: 'Reçu CE-48213',
      texte: 'Bonjour Roland',
    });
    expect((await trouver('achatTermine')).objet).toBe(objet);
    const sms = await trouver('codeRetrait');
    expect(codeErreur(await essayer(sms.idModeleMessage, null))).toBe('CANAL_INDISPONIBLE');
  });
});

describe('valeur propre à un pays', () => {
  it('remplace la valeur globale pour ce pays seulement', async () => {
    const { configuration } = api.contexte;
    const globale = await Parametre.findOne({ where: { cle: 'frais.retrait.pourcentage' }, rejectOnEmpty: true });
    const { typeValeur, groupe, libelle } = globale;
    await Parametre.create({
      cle: globale.cle,
      portee: 'cm',
      valeur: '2',
      typeValeur,
      groupe,
      libelle,
      dateEffet: new Date(),
    });
    configuration.invalider();
    expect(await configuration.lire('frais.retrait.pourcentage', { pays: 'cm' })).toBe('2');
    expect(await configuration.lire('frais.retrait.pourcentage', { pays: 'cd' })).toBe('1');
    expect(await configuration.lire('frais.retrait.pourcentage')).toBe('1');
  });
});
