import type { BrowserContext, Page, Route } from '@playwright/test';
import { ESPACES, type Espace } from '../../src/config/espaces';
import type { components } from '../../src/lib/api/schema';
import { ACTIFS } from './actifsSimules';
import { CLIENTS } from './clientsSimules';
import { CONFIGURATION } from './configurationSimulee';
import { ECHANGES, OPERATEURS } from './echangesSimules';
import { SUIVI } from './suiviSimule';

type Schemas = components['schemas'];
export type Reponse = { statut?: number; corps?: unknown; image?: Buffer };
type Requete = { corps: unknown; adresse: URL; cle: string | null };
export type Reponses = Record<string, Reponse | ((requete: Requete) => Reponse)>;

const ilYA = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
const JOUR = 24 * 60;

export const compte: Schemas['Compte'] = {
  prenom: 'Roland',
  nom: 'Rugenge',
  email: 'roland.r@exemple.com',
  emailMasque: 'r•••••@exemple.com',
  telephone: '+243812345678',
  pays: { codeIso2: 'cd', nom: 'Congo (RDC)' },
  niveauVerification: 1,
  codeParrainage: 'CE-7Q4K',
  langue: 'fr',
  codeDeviseAffichage: 'USD',
  theme: 'systeme',
  dateInscription: '2026-03-14T09:00:00.000Z',
};

const securite: Schemas['SecuriteClient'] = {
  dateModificationMotDePasse: ilYA(90 * JOUR),
  dateActivationTotp: null,
  codesSecoursRestants: 0,
  codesSecoursTotal: 8,
  exigeCodeNouvelAppareil: true,
  autoriseMultiAppareils: true,
  minutesInactivite: 15,
};

const sessions = (plateforme: 'web' | 'backoffice'): Schemas['Sessions'] => ({
  donnees: [
    { idSession: '1', nomAppareil: 'Chrome · Windows', plateforme, ville: null, dateDerniereActivite: ilYA(0), estCourante: true },
    {
      idSession: '2',
      nomAppareil: 'Samsung Galaxy A54',
      plateforme: 'android',
      ville: null,
      dateDerniereActivite: ilYA(130),
      estCourante: false,
    },
  ],
});

const PERMISSIONS: Schemas['Roles']['permissions'] = [
  { code: 'ordres.voir', module: 'ordres', libelle: 'Voir les ordres' },
  { code: 'ordres.valider', module: 'ordres', libelle: "Valider ou rejeter un ordre d'achat ou de vente" },
  { code: 'retraits.voir', module: 'retraits', libelle: 'Voir les retraits' },
  { code: 'retraits.validerNiveau1', module: 'retraits', libelle: "Première validation d'un retrait" },
  { code: 'retraits.validerNiveau2', module: 'retraits', libelle: "Seconde validation d'un retrait" },
  { code: 'retraits.validerSeuil', module: 'retraits', libelle: 'Valider un retrait au-dessus du seuil' },
  { code: 'envois.voir', module: 'envois', libelle: 'Voir les envois entre clients' },
  { code: 'envois.controler', module: 'envois', libelle: 'Débloquer ou refuser un envoi bloqué' },
  { code: 'clients.voir', module: 'clients', libelle: 'Voir les clients et leur fiche' },
  { code: 'clients.suspendre', module: 'clients', libelle: 'Suspendre ou réactiver un client' },
  { code: 'kyc.voir', module: 'kyc', libelle: "Voir les vérifications d'identité" },
  { code: 'kyc.decider', module: 'kyc', libelle: 'Valider ou refuser une identité' },
  { code: 'finance.rapprochement', module: 'finance', libelle: 'Importer et clôturer les rapprochements' },
  { code: 'finance.reserves', module: 'finance', libelle: 'Voir les réserves et les moyens de paiement' },
  { code: 'finance.moyensPaiement', module: 'finance', libelle: 'Modifier les numéros marchands et les adresses' },
  { code: 'configuration.voir', module: 'configuration', libelle: 'Voir la configuration' },
  { code: 'configuration.fraisLimites', module: 'configuration', libelle: 'Modifier les taux, les frais et les limites' },
  { code: 'configuration.paysReseaux', module: 'configuration', libelle: 'Modifier les pays, opérateurs et réseaux' },
  { code: 'configuration.generaux', module: 'configuration', libelle: 'Modifier les paramètres généraux' },
  { code: 'configuration.approuver', module: 'configuration', libelle: 'Approuver une modification sensible' },
  { code: 'croissance.modeles', module: 'croissance', libelle: 'Gérer les modèles de messages' },
  { code: 'supervision.voir', module: 'supervision', libelle: 'Voir la supervision' },
  { code: 'equipe.voir', module: 'equipe', libelle: "Voir l'équipe et les rôles" },
  { code: 'equipe.gerer', module: 'equipe', libelle: 'Inviter, modifier ou désactiver un membre' },
  { code: 'audit.voir', module: 'audit', libelle: "Voir le journal d'audit" },
];
const accorder = (niveau: 'complet' | 'lecture', codes = PERMISSIONS.map(({ code }) => code)) =>
  Object.fromEntries(codes.map((code) => [code, niveau]));

const roles: Schemas['Roles'] = {
  permissions: PERMISSIONS,
  roles: [
    {
      code: 'superAdministrateur',
      nom: 'Super administrateur',
      description: 'Tout, y compris équipe, rôles et retraits au-dessus du seuil.',
      permissions: accorder('complet'),
    },
    {
      code: 'agentValidation',
      nom: 'Agent de validation',
      description: "Ordres d'achat et de vente, première validation des retraits.",
      permissions: accorder('complet', ['ordres.voir', 'ordres.valider', 'clients.voir']),
    },
    {
      code: 'supportConformite',
      nom: 'Support et conformité',
      description: 'Clients, KYC, tickets, litiges, suspensions.',
      permissions: accorder('complet', ['ordres.voir', 'clients.voir', 'clients.suspendre', 'kyc.voir', 'kyc.decider']),
    },
    {
      code: 'finance',
      nom: 'Finance',
      description: 'Taux, frais, limites, réserves, rapprochement, seconde validation des retraits.',
      permissions: accorder('complet', ['ordres.voir', 'finance.rapprochement', 'configuration.voir']),
    },
    { code: 'auditeur', nom: 'Auditeur', description: 'Lecture seule sur tout, aucune action.', permissions: accorder('lecture') },
    {
      code: 'marketingContenu',
      nom: 'Marketing et contenu',
      description: 'Parrainage, annonces, contenus, modèles de messages.',
      permissions: {},
    },
    {
      code: 'technique',
      nom: 'Technique',
      description: 'Supervision et paramètres techniques, aucun accès aux fonds.',
      permissions: accorder('complet', ['supervision.voir']),
    },
  ],
};

export const profil: Schemas['ProfilMembre'] = {
  idMembre: '1',
  nomComplet: 'Jonas Kabila',
  email: 'jonas.kabila@congo-exchange.com',
  telephone: '+243812345678',
  langue: 'fr',
  theme: 'systeme',
  dateCreation: '2026-03-02T08:00:00.000Z',
  role: { code: 'superAdministrateur', nom: 'Super administrateur' },
  permissions: accorder('complet'),
  minutesInactivite: 30,
};

export const profilAgent: Schemas['ProfilMembre'] = {
  ...profil,
  nomComplet: 'Awa Diallo',
  role: { code: 'agentValidation', nom: 'Agent de validation' },
  permissions: accorder('complet', ['ordres.voir', 'ordres.valider', 'clients.voir']),
};

const membres: Schemas['Membres'] = {
  donnees: (
    [
      ['1', 'Jonas Kabila', 'superAdministrateur', 'Super administrateur', 'actif', 1],
      ['2', 'Awa Diallo', 'agentValidation', 'Agent de validation', 'actif', 12],
      ['3', 'Mireille Ngoma', 'supportConformite', 'Support et conformité', 'actif', 45],
      ['4', 'Didier Mbemba', 'finance', 'Finance', 'suspendu', 3 * JOUR],
      ['5', 'Sarah Ilunga', 'technique', 'Technique', 'invite', null],
    ] as const
  ).map(([idMembre, nomComplet, codeRole, nomRole, statut, minutes]) => ({
    idMembre,
    nomComplet,
    emailMasque: `${nomComplet.charAt(0).toLowerCase()}•••••@congo-exchange.com`,
    codeRole,
    nomRole,
    statut,
    doubleAuthentificationActive: statut !== 'invite',
    dateDerniereActivite: minutes === null ? null : ilYA(minutes),
  })),
};

const invitations: Schemas['Invitations'] = {
  donnees: [
    {
      idInvitation: '9',
      email: 'grace.mutombo@congo-exchange.com',
      nomComplet: 'Grâce Mutombo',
      codeRole: 'auditeur',
      nomRole: 'Auditeur',
      estExpiree: false,
      dateExpiration: ilYA(-2 * JOUR),
      dateCreation: ilYA(5),
    },
  ],
};

const evenement: Schemas['DetailEvenementAudit'] = {
  idEvenementAudit: '104',
  dateAction: ilYA(20),
  acteur: 'membre',
  auteur: { nom: 'Jonas Kabila', role: 'Super administrateur' },
  action: 'membre.roleModifie',
  entite: 'membresEquipe',
  idEntite: '2',
  valeurAvant: { role: 'supportConformite' },
  valeurApres: { role: 'agentValidation' },
  motif: 'Changement de poste',
  adresseIpMasquee: '41.243.•.•',
  approbateur: null,
  appareil: 'Chrome · Windows',
  idRequete: 'req_8f2c41',
  empreinte: '9b1c5f0e7a3d4826b1c0f9e8d7a6b5c4e3f2a1b0c9d8e7f6a5b4c3d2e1f0a9b8',
  empreintePrecedente: '1f0a9b8c7d6e5f4a3b2c1d0e9f8a7b6c5d4e3f2a1b0c9d8e7f6a5b4c3d2e1f0a',
};

const journal: Schemas['JournalAudit'] = {
  donnees: [
    evenement,
    {
      ...evenement,
      idEvenementAudit: '103',
      dateAction: ilYA(45),
      action: 'membre.connexion',
      valeurAvant: null,
      valeurApres: null,
      motif: null,
    },
    {
      ...evenement,
      idEvenementAudit: '102',
      dateAction: ilYA(80),
      acteur: 'client',
      auteur: { nom: 'R. Rugenge', role: null },
      action: 'client.motDePasseModifie',
      entite: 'utilisateurs',
      valeurAvant: null,
      valeurApres: null,
      motif: null,
    },
  ],
  curseurSuivant: null,
};

export const etapeEmail: Schemas['EtapeAttendue'] = {
  etape: 'verificationEmail',
  jetonEtape: 'jeton-etape-de-test-0001',
  destination: 'r•••••@exemple.com',
  secondesAvantRenvoi: 60,
  dateExpiration: ilYA(-10),
};

export const preparation: Schemas['PreparationTotp'] = {
  secret: 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP',
  adresse: 'otpauth://totp/Congo%20Exchange:roland.r@exemple.com?secret=JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP',
  jetonActivation: 'jeton-activation-de-test-01',
};

const PAYS = [
  ['cd', 'Congo (RDC)', '+243', 'CDF'],
  ['cg', 'Congo', '+242', 'XAF'],
  ['cm', 'Cameroun', '+237', 'XAF'],
] as const;

const PAR_DEFAUT: Reponses = {
  'GET /v1/config/public': {
    corps: {
      parametres: {
        'sessions.inactiviteClientMinutes': 15,
        'motDePasse.longueurMinimaleClient': 8,
        'motDePasse.longueurMinimaleEquipe': 12,
        'motDePasse.lienValiditeMinutes': 30,
        'codes.delaiRenvoiSecondes': 60,
        'frais.achat.pourcentage': '5',
        'frais.vente.pourcentage': '3',
        'limites.achat.minimum': '10',
        'parrainage.actif': true,
        'parrainage.gainParInscription': '0.05',
        'fichiers.tailleMaxKycMo': 5,
        'ordres.delaiPaiementMinutes': 15,
        'frais.retrait.minimum': '1',
        'retraits.identiteObligatoire': true,
        'retraits.codeConfirmation': true,
        'retraits.delaiAnnonce': '24 à 48 h',
        'kyc.delaiCibleHeures': 24,
        'assistance.whatsapp': '+243990000210',
        'assistance.horaires': '8 h à 20 h',
      },
      versionsMobiles: { android: null, ios: null },
    } satisfies Schemas['ConfigurationPublique'],
  },
  'GET /v1/pays': {
    corps: {
      donnees: PAYS.map(([codeIso2, nom, indicatifTelephonique, codeDevise]) => ({
        codeIso2,
        nom,
        indicatifTelephonique,
        region: 'afriqueCentrale' as const,
        codeDevise,
        inscriptionsOuvertes: codeIso2 !== 'cm',
        operateurs: codeIso2 === 'cd' ? OPERATEURS : [],
      })),
    } satisfies Schemas['ListePays'],
  },
  'GET /v1/compte': { corps: compte },
  'GET /v1/compte/securite': { corps: securite },
  'GET /v1/compte/sessions': { corps: sessions('web') },
  'POST /v1/compte/totp/preparation': { corps: preparation },
  'POST /v1/auth/deconnexion': { statut: 204 },
  'POST /v1/equipe/auth/deconnexion': { statut: 204 },
  'POST /v1/equipe/auth/invitation': {
    corps: {
      email: 'awa.diallo@congo-exchange.com',
      nomComplet: 'Awa Diallo',
      nomRole: 'Agent de validation',
      nomInvitant: 'Jonas Kabila',
    } satisfies Schemas['InvitationRecue'],
  },
  'GET /v1/equipe/moi': { corps: profil },
  'GET /v1/equipe/moi/securite': {
    corps: {
      dateModificationMotDePasse: ilYA(60 * JOUR),
      dateActivationTotp: ilYA(200 * JOUR),
      codesSecoursRestants: 6,
      codesSecoursTotal: 8,
    } satisfies Schemas['EtatSecurite'],
  },
  'GET /v1/equipe/moi/sessions': { corps: sessions('backoffice') },
  'GET /v1/equipe/moi/notifications': {
    corps: {
      donnees: [
        { code: 'nouvelOrdre', parApplication: true, parEmail: false, parWhatsapp: false },
        { code: 'ordreEnRetard', parApplication: false, parEmail: true, parWhatsapp: true },
        { code: 'resumeQuotidien', parApplication: false, parEmail: false, parWhatsapp: false },
      ],
    } satisfies Schemas['PreferencesMembre'],
  },
  'GET /v1/equipe/membres': { corps: membres },
  'GET /v1/equipe/roles': { corps: roles },
  'GET /v1/equipe/invitations': { corps: invitations },
  'GET /v1/audit': { corps: journal },
  'GET /v1/audit/104': { corps: evenement },
  ...ACTIFS,
  ...ECHANGES,
  ...SUIVI,
  ...CLIENTS,
  ...CONFIGURATION,
};

export const refus = (statut: number, code: string, details: Record<string, unknown> = {}): Reponse => ({
  statut,
  corps: { erreur: { code, message: code, details, idRequete: 'req_test01' } } satisfies Schemas['Erreur'],
});

/** Répond à la place de l'API, selon le contrat. Une route non prévue répond 404 et se voit dans la page. */
export async function simulerApi(page: Page, reponses: Reponses = {}): Promise<void> {
  const toutes = { ...PAR_DEFAUT, ...reponses };
  await page.route(/:\d+\/v1\//, async (route: Route) => {
    const requete = route.request();
    const entetes = {
      'Access-Control-Allow-Origin': new URL(page.url()).origin,
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Headers': 'content-type, x-platform, idempotency-key',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE',
    };
    if (requete.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: entetes });
    const adresse = new URL(requete.url());
    const prevue = toutes[`${requete.method()} ${adresse.pathname}`];
    const estJson = (requete.headers()['content-type'] ?? '').startsWith('application/json');
    const envoye: unknown = estJson ? requete.postDataJSON() : null;
    const {
      statut = 200,
      corps,
      image,
    } = (typeof prevue === 'function' ? prevue({ corps: envoye, adresse, cle: requete.headers()['idempotency-key'] ?? null }) : prevue) ??
    refus(404, 'RESSOURCE_INTROUVABLE');
    if (image) return route.fulfill({ status: statut, headers: entetes, contentType: 'image/png', body: image });
    return route.fulfill(
      corps === undefined
        ? { status: statut, headers: entetes }
        : { status: statut, headers: entetes, json: corps },
    );
  });
}

/** Le site ne vérifie que la présence du cookie de session, posé par l'API. */
export async function ouvrirSession(context: BrowserContext, espace: Espace): Promise<void> {
  await context.addCookies([
    { name: ESPACES[espace].cookieSession, value: 'test', domain: 'localhost', path: '/', httpOnly: true },
  ]);
}
