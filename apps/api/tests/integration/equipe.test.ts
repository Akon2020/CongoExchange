import { AdresseIpBloquee, EvenementAudit, InvitationEquipe, MembreEquipe, Session } from '../../src/db/models';
import { schemaDetailEvenement, schemaJournal, schemaVerification } from '../../src/modules/audit/audit.schema';
import { schemaEtatSecurite } from '../../src/modules/compte/compte.schema';
import {
  schemaConnexionEquipe,
  schemaInvitationEnvoyee,
  schemaInvitationRecue,
  schemaInvitations,
  schemaMembres,
  schemaPreferences,
  schemaProfil,
  schemaRoles,
} from '../../src/modules/equipe/equipe.schema';
import {
  codeErreur,
  codeTotp,
  conforme,
  lireCorps,
  lireJetonLien,
  navigateur,
  preparerApi,
  type Api,
} from './outils/base';

const MOT_DE_PASSE = 'Bukavu-2026!';
const ADMIN = 'admin@exemple.test';

type Site = ReturnType<typeof navigateur>;
interface Membre {
  site: Site;
  idMembre: string;
  secret: string;
  codesSecours: string[];
}

let api: Api;
let admin: Membre;

const idDe = async (email: string) =>
  (await MembreEquipe.findOne({ where: { email }, rejectOnEmpty: true })).idMembre;

async function rejoindre(email: string, jeton: string): Promise<Membre> {
  const site = navigateur(api.app, 'backoffice');
  const body = await lireCorps(site('post', '/v1/equipe/auth/invitation/acceptation', {
    jeton,
    motDePasse: MOT_DE_PASSE,
  }).expect(200));
  return activer(site, email, body);
}

async function activer(site: Site, email: string, corps: unknown): Promise<Membre> {
  const etape = conforme(schemaConnexionEquipe, corps);
  if (etape.etape !== 'activationTotp') throw new Error(`Étape inattendue : ${etape.etape}`);
  const { secret, jetonActivation } = etape.preparation;
  const body = await lireCorps(site('post', '/v1/equipe/auth/totp/activation', {
    jetonEtape: etape.jetonEtape,
    jetonActivation,
    code: codeTotp(secret, -1),
  }).expect(200));
  const fin = conforme(schemaConnexionEquipe, body);
  if (fin.etape !== 'terminee') throw new Error(`Étape inattendue : ${fin.etape}`);
  return { site, idMembre: await idDe(email), secret, codesSecours: fin.codesSecours ?? [] };
}

async function inviter(email: string, codeRole: string): Promise<Membre> {
  const corps = { email, nomComplet: 'Didier Bisimwa', codeRole };
  const body = await lireCorps(admin.site('post', '/v1/equipe/invitations', corps).expect(201));
  expect(conforme(schemaInvitationEnvoyee, body).emailEnvoye).toBe(true);
  return rejoindre(email, lireJetonLien(await api.dernierEmail(email)));
}

beforeAll(async () => {
  api = await preparerApi('equipe');
  const lien = await api.contexte.invitations.inviterPremierSuperAdmin(ADMIN, 'Jonas Kabila');
  admin = await rejoindre(ADMIN, lien.split('#jeton=')[1] ?? '');
}, 120_000);
afterAll(() => api.fermer());

describe('mise en service', () => {
  it("ne crée le premier Super administrateur qu'une fois", async () => {
    expect(admin.codesSecours).toHaveLength(8);
    await expect(
      api.contexte.invitations.inviterPremierSuperAdmin('autre@exemple.test', 'Autre'),
    ).rejects.toMatchObject({ code: 'EQUIPE_EXISTANTE' });
  });
});

describe('invitation', () => {
  it("se lit, s'accepte une seule fois et impose la validation en deux étapes", async () => {
    const email = 'agent@exemple.test';
    const corps = { email, nomComplet: 'Didier Bisimwa', codeRole: 'agentValidation' };
    await admin.site('post', '/v1/equipe/invitations', corps).expect(201);
    const jeton = lireJetonLien(await api.dernierEmail(email));
    const site = navigateur(api.app, 'backoffice');
    const lecture = await site('post', '/v1/equipe/auth/invitation', { jeton }).expect(200);
    expect(conforme(schemaInvitationRecue, lecture.body)).toEqual({
      email,
      nomComplet: 'Didier Bisimwa',
      nomRole: 'Agent de validation',
      nomInvitant: 'Jonas Kabila',
    });
    const faible = await site('post', '/v1/equipe/auth/invitation/acceptation', { jeton, motDePasse: 'Bukavu2026' });
    expect(codeErreur(faible)).toBe('MOT_DE_PASSE_TROP_FAIBLE');
    await site('post', '/v1/equipe/auth/invitation/acceptation', { jeton, motDePasse: MOT_DE_PASSE }).expect(200);
    await site('get', '/v1/equipe/moi').expect(401);
    const rejeu = await site('post', '/v1/equipe/auth/invitation/acceptation', { jeton, motDePasse: MOT_DE_PASSE });
    expect(codeErreur(rejeu)).toBe('INVITATION_EXPIREE');

    // L'activation abandonnée reprend à la connexion suivante.
    const body = await lireCorps(site('post', '/v1/equipe/auth/connexion', { email, motDePasse: MOT_DE_PASSE }).expect(200));
    const agent = await activer(site, email, body);
    const profil = conforme(schemaProfil, (await agent.site('get', '/v1/equipe/moi').expect(200)).body);
    expect(profil.permissions).toMatchObject({ 'ordres.valider': 'complet', 'clients.voir': 'lecture' });
    expect(profil.permissions).not.toHaveProperty('equipe.voir');
  });

  it("se renvoie avec un nouveau lien, s'annule et expire", async () => {
    const email = 'attente@exemple.test';
    const corps = { email, nomComplet: 'En Attente', codeRole: 'finance' };
    const body = await lireCorps(admin.site('post', '/v1/equipe/invitations', corps).expect(201));
    const { idInvitation } = conforme(schemaInvitationEnvoyee, body);
    const ancien = lireJetonLien(await api.dernierEmail(email));
    await admin.site('post', `/v1/equipe/invitations/${idInvitation}/renvoi`).expect(200);
    const nouveau = lireJetonLien(await api.dernierEmail(email));
    const lire = (jeton: string) => navigateur(api.app)('post', '/v1/equipe/auth/invitation', { jeton });
    await lire(ancien).expect(410);
    await lire(nouveau).expect(200);

    await InvitationEquipe.update({ dateExpiration: new Date(0) }, { where: { idInvitation } });
    await lire(nouveau).expect(410);
    const liste = await admin.site('get', '/v1/equipe/invitations').expect(200);
    expect(conforme(schemaInvitations, liste.body).donnees).toMatchObject([{ email, estExpiree: true }]);
    await admin.site('delete', `/v1/equipe/invitations/${idInvitation}`).expect(204);
    await admin.site('delete', `/v1/equipe/invitations/${idInvitation}`).expect(404);
  });
});

describe('connexion', () => {
  const connecter = async (site: Site, email = ADMIN) => {
    const body = await lireCorps(site('post', '/v1/equipe/auth/connexion', { email, motDePasse: MOT_DE_PASSE }));
    const etape = conforme(schemaConnexionEquipe, body);
    if (etape.etape !== 'totp') throw new Error(`Étape inattendue : ${etape.etape}`);
    return etape.jetonEtape;
  };

  it('exige un code, valable une fois, et pose des cookies propres au back-office', async () => {
    const site = navigateur(api.app, 'backoffice');
    const valider = async (code: string) =>
      site('post', '/v1/equipe/auth/connexion/validation', { jetonEtape: await connecter(site), code });
    const reponse = await valider(codeTotp(admin.secret));
    expect(conforme(schemaConnexionEquipe, reponse.body)).not.toHaveProperty('jetons');
    const noms = (reponse.headers['set-cookie'] as unknown as string[]).map((c) => c.split('=')[0]);
    expect(noms).toEqual(['ce_equipe_acces', 'ce_equipe_rafraichissement']);
    expect(codeErreur(await valider(codeTotp(admin.secret)))).toBe('CODE_INVALIDE');
    expect((await valider(admin.codesSecours[0] ?? '')).status).toBe(200);
    await site('post', '/v1/equipe/auth/rafraichissement').expect(200);
    await site('get', '/v1/compte').expect(401);
  });

  it('ferme la session après 30 minutes sans activité', async () => {
    const membre = await inviter('inactif@exemple.test', 'auditeur');
    const reculer = (minutes: number) =>
      Session.update(
        { dateDerniereActivite: new Date(Date.now() - minutes * 60_000) },
        { where: { idMembre: membre.idMembre } },
      );
    await reculer(29);
    await membre.site('get', '/v1/equipe/moi').expect(200);
    await reculer(31);
    await membre.site('get', '/v1/equipe/moi').expect(401);
  });

  it('refuse une adresse IP bloquée', async () => {
    const blocage = await AdresseIpBloquee.create({ adresseIp: '127.0.0.1', motif: 'manuel' });
    const site = navigateur(api.app, 'backoffice');
    const reponse = await site('post', '/v1/equipe/auth/connexion', { email: ADMIN, motDePasse: MOT_DE_PASSE });
    expect(codeErreur(reponse)).toBe('ACCES_REFUSE');
    await blocage.update({ dateDeblocage: new Date() });
    await connecter(site);
  });

  it('réinitialise le mot de passe sans contourner la validation en deux étapes', async () => {
    const email = 'oubli@exemple.test';
    const membre = await inviter(email, 'finance');
    await membre.site('post', '/v1/equipe/auth/mot-de-passe-oublie', { email }).expect(202);
    const recu = await api.dernierEmail(email);
    expect(recu.texte).toContain('/admin/reinitialisation#jeton=');
    const corps = { jeton: lireJetonLien(recu), motDePasse: MOT_DE_PASSE };
    // Un lien de l'équipe ne sert pas à l'espace client.
    await membre.site('post', '/v1/auth/reinitialisation', corps).expect(410);
    await membre.site('post', '/v1/equipe/auth/reinitialisation', corps).expect(204);
    await membre.site('get', '/v1/equipe/moi').expect(401);
    await connecter(membre.site, email);
  });
});

describe('permissions', () => {
  it('renvoie 403 sans la permission, et limite « lecture » à la consultation', async () => {
    const support = await inviter('support@exemple.test', 'supportConformite');
    for (const chemin of ['/v1/equipe/membres', '/v1/equipe/roles', '/v1/audit']) {
      expect(codeErreur(await support.site('get', chemin).expect(403))).toBe('PERMISSION_REFUSEE');
    }
    const auditeur = await inviter('auditeur@exemple.test', 'auditeur');
    const membres = await auditeur.site('get', '/v1/equipe/membres').expect(200);
    expect(conforme(schemaMembres, membres.body).donnees.find((m) => m.idMembre === admin.idMembre)).toMatchObject({
      emailMasque: 'a•••••@exemple.test',
      codeRole: 'superAdministrateur',
      doubleAuthentificationActive: true,
    });
    const corps = { email: 'x@exemple.test', nomComplet: 'Test', codeRole: 'finance' };
    await auditeur.site('post', '/v1/equipe/invitations', corps).expect(403);
    await auditeur.site('post', `/v1/equipe/membres/${support.idMembre}/suspension`, { motif: 'Essai' }).expect(403);
  });

  it('publie la matrice des 7 rôles et 41 permissions', async () => {
    const body = await lireCorps(admin.site('get', '/v1/equipe/roles').expect(200));
    const { permissions, roles } = conforme(schemaRoles, body);
    expect(permissions).toHaveLength(41);
    expect(roles).toHaveLength(7);
    expect(Object.keys(roles[0]?.permissions ?? {})).toHaveLength(41);
  });
});

describe('gestion des membres', () => {
  it('change le rôle, suspend, réactive et désactive, avec effet immédiat', async () => {
    const membre = await inviter('membre@exemple.test', 'finance');
    const chemin = `/v1/equipe/membres/${membre.idMembre}`;
    await membre.site('get', '/v1/audit').expect(403);
    await admin.site('patch', chemin, { codeRole: 'auditeur' }).expect(204);
    await membre.site('get', '/v1/audit').expect(200);

    const motif = { motif: 'Départ en congé' };
    await admin.site('post', `${chemin}/suspension`, motif).expect(204);
    await membre.site('get', '/v1/equipe/moi').expect(401);
    const connexion = { email: 'membre@exemple.test', motDePasse: MOT_DE_PASSE };
    expect(codeErreur(await membre.site('post', '/v1/equipe/auth/connexion', connexion))).toBe('COMPTE_SUSPENDU');
    expect(codeErreur(await admin.site('post', `${chemin}/suspension`, motif))).toBe('STATUT_INCOMPATIBLE');
    await admin.site('post', `${chemin}/reactivation`, motif).expect(204);

    await admin.site('post', `${chemin}/reinitialisation-totp`, motif).expect(204);
    const body = await lireCorps(membre.site('post', '/v1/equipe/auth/connexion', connexion).expect(200));
    await activer(membre.site, connexion.email, body);

    await admin.site('post', `${chemin}/desactivation`, motif).expect(204);
    const refus = await membre.site('post', '/v1/equipe/auth/connexion', connexion);
    expect(codeErreur(refus)).toBe('IDENTIFIANTS_INVALIDES');
  });

  it("interdit d'agir sur soi-même et garde un Super administrateur", async () => {
    const soi = `/v1/equipe/membres/${admin.idMembre}`;
    expect(codeErreur(await admin.site('patch', soi, { codeRole: 'finance' }))).toBe('ACTION_SUR_SOI');

    const second = await inviter('second@exemple.test', 'superAdministrateur');
    const retirer = (auteur: Membre, cible: Membre) =>
      auteur.site('patch', `/v1/equipe/membres/${cible.idMembre}`, { codeRole: 'finance' });
    // Chacun retire l'autre au même instant : un seul doit réussir.
    const reponses = await Promise.all([retirer(admin, second), retirer(second, admin)]);
    expect(reponses.filter(({ status }) => status === 204)).toHaveLength(1);
    const actifs = await MembreEquipe.count({ where: { idRole: '1', statut: 'actif' } });
    expect(actifs).toBe(1);
    await MembreEquipe.update({ idRole: '1' }, { where: { idMembre: admin.idMembre } });
  });
});

describe('mon profil', () => {
  it('modifie le profil et les notifications', async () => {
    const body = await lireCorps(admin.site('patch', '/v1/equipe/moi', { telephone: '+243990000118', theme: 'sombre' }));
    expect(conforme(schemaProfil, body)).toMatchObject({ telephone: '+243990000118', theme: 'sombre' });
    conforme(schemaEtatSecurite, (await admin.site('get', '/v1/equipe/moi/securite').expect(200)).body);
    const choix = { code: 'resumeQuotidien', parApplication: false, parEmail: true, parWhatsapp: false };
    for (let fois = 0; fois < 2; fois += 1) {
      const reponse = await admin.site('put', '/v1/equipe/moi/notifications', { donnees: [choix] }).expect(200);
      expect(conforme(schemaPreferences, reponse.body).donnees).toContainEqual(choix);
    }
  });
});

describe("journal d'audit", () => {
  it('chaîne toutes les entrées, même écrites en même temps', async () => {
    const { sequelize, audit } = api.contexte;
    await Promise.all(
      Array.from({ length: 10 }, (_, rang) =>
        sequelize.transaction((transaction) =>
          audit.enregistrer(
            {
              acteur: { type: 'systeme' },
              action: 'essai.simultane',
              entite: 'parametres',
              // Clés hors ordre alphabétique et types variés : MySQL réécrit cet objet.
              apres: { zone: rang, actif: true, details: { b: '5.00', a: null, liste: [1, 'deux'] } },
            },
            transaction,
          ),
        ),
      ),
    );
    const body = await lireCorps(admin.site('get', '/v1/audit/verification').expect(200));
    expect(conforme(schemaVerification, body)).toEqual({
      estIntacte: true,
      nombreVerifie: await EvenementAudit.count(),
      idPremiereRupture: null,
    });
  });

  it('se consulte par page, avec filtres et détail', async () => {
    const lire = async (requete: string) =>
      conforme(schemaJournal, (await admin.site('get', `/v1/audit?${requete}`).expect(200)).body);
    const premiere = await lire('limite=3');
    const seconde = await lire(`limite=3&curseur=${premiere.curseurSuivant}`);
    const ids = [...premiere.donnees, ...seconde.donnees].map((e) => Number(e.idEvenementAudit));
    expect(ids).toEqual([...new Set(ids)].sort((a, b) => b - a));

    const connexions = await lire(`action=membre.connexion&idMembre=${admin.idMembre}`);
    expect(connexions.donnees[0]).toMatchObject({
      auteur: { nom: 'Jonas Kabila', role: 'Super administrateur' },
      adresseIpMasquee: '127.0.•••.1',
    });
    const detail = await admin.site('get', `/v1/audit/${connexions.donnees[0]?.idEvenementAudit}`).expect(200);
    expect(conforme(schemaDetailEvenement, detail.body).appareil).toBe('Chrome · Windows');
    expect((await lire('dateFin=2020-01-01T00:00:00.000Z')).donnees).toEqual([]);
    await admin.site('get', '/v1/audit/999999').expect(404);
  });

  it('signale une entrée modifiée en contournant les déclencheurs', async () => {
    const { sequelize, audit } = api.contexte;
    const cible = await EvenementAudit.findOne({ order: [['idEvenementAudit', 'ASC']], offset: 2, rejectOnEmpty: true });
    await sequelize.query('DROP TRIGGER trgEvenementsAuditBloquerUpdate');
    await sequelize.query("UPDATE evenementsAudit SET motif = 'falsifié' WHERE idEvenementAudit = ?", {
      replacements: [cible.idEvenementAudit],
    });
    expect(await audit.verifierChaine()).toEqual({
      estIntacte: false,
      nombreVerifie: 2,
      idPremiereRupture: cible.idEvenementAudit,
    });
  });
});
