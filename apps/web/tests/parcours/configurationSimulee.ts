import type { components } from '../../src/lib/api/schema';

type Schemas = components['schemas'];
type Parametre = Schemas['Parametres']['donnees'][number];
type Pays = Schemas['PaysGestion']['donnees'][number];
type Modification = Schemas['Modification'];

const ilYA = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
const JOUR = 24 * 60;

const PARAMETRES: [
  cle: string,
  valeur: unknown,
  typeValeur: Parametre['typeValeur'],
  unite: string | null,
  groupe: string,
  section: Parametre['section'],
  libelle: string,
  estSensible: boolean,
  description?: string,
][] = [
  ['frais.achat.pourcentage', '5', 'pourcentage', '%', 'frais', 'tauxFrais', "Frais d'achat", true],
  ['frais.vente.pourcentage', '3', 'pourcentage', '%', 'frais', 'tauxFrais', 'Frais de vente', true],
  ['frais.conversion.pourcentage', '1', 'pourcentage', '%', 'frais', 'tauxFrais', 'Frais de conversion', true],
  ['frais.envoi.pourcentage', '2', 'pourcentage', '%', 'frais', 'tauxFrais', "Frais d'envoi entre clients", true],
  ['frais.retrait.pourcentage', '1', 'pourcentage', '%', 'frais', 'tauxFrais', 'Frais de retrait', true],
  ['frais.retrait.minimum', '1', 'montant', 'USDT', 'frais', 'tauxFrais', 'Frais de retrait minimum', true],
  ['limites.achat.minimum', '10', 'montant', 'USD', 'limites', 'reglesLimites', 'Achat minimum', true, 'Montant payé par le client.'],
  ['limites.achat.maximum', '1000', 'montant', 'USD', 'limites', 'reglesLimites', 'Achat maximum par opération', true, 'Au-dessus, le client contacte le support.'],
  ['limites.vente.minimum', '5', 'montant', 'USDT', 'limites', 'reglesLimites', 'Vente minimum', true, 'Quantité envoyée par le client.'],
  ['limites.retrait.minimum', '2', 'montant', 'USDT', 'limites', 'reglesLimites', 'Retrait minimum', true],
  ['retraits.identiteObligatoire', true, 'booleen', null, 'securite', 'reglesLimites', 'Identité obligatoire avant un retrait', true],
  ['retraits.codeConfirmation', true, 'booleen', null, 'securite', 'reglesLimites', 'Code de confirmation pour les retraits', true],
  ['retraits.seuilSuperAdmin', '1000', 'montant', 'USDT', 'securite', 'reglesLimites', 'Seuil de validation Super administrateur', true],
  ['cours.dureeValiditeMinutes', 15, 'duree', 'min', 'delais', 'reglesLimites', 'Validité du cours après confirmation', true],
  ['ordres.delaiCibleMinutes', 30, 'duree', 'min', 'delais', 'reglesLimites', 'Délai cible de traitement', false],
  ['retraits.delaiAnnonce', '24 à 48 h', 'texte', null, 'delais', 'reglesLimites', 'Délai de retrait annoncé', false],
  ['maintenance.active', false, 'booleen', null, 'maintenance', 'parametresGeneraux', 'Mode maintenance', false, 'Suspend les opérations et affiche le message aux clients.'],
  ['maintenance.message', '', 'texte', null, 'maintenance', 'parametresGeneraux', 'Message de maintenance', false],
  ['maintenance.debut', null, 'texte', null, 'maintenance', 'parametresGeneraux', 'Début de la maintenance prévue', false],
  ['maintenance.fin', null, 'texte', null, 'maintenance', 'parametresGeneraux', 'Fin de la maintenance prévue', false],
  ['sessions.inactiviteClientMinutes', 15, 'duree', 'min', 'sessions', 'parametresGeneraux', 'Déconnexion des clients après inactivité', false],
  ['connexion.essaisMaximum', 3, 'nombre', null, 'sessions', 'parametresGeneraux', 'Essais avant blocage', false],
  ['equipe.doubleAuthentificationObligatoire', true, 'booleen', null, 'sessions', 'parametresGeneraux', "Validation en deux étapes obligatoire pour l'équipe", true],
  ['assistance.whatsapp', '', 'texte', null, 'assistance', 'parametresGeneraux', "Numéro WhatsApp de l'assistance", false],
  ['assistance.email', 'support@congo-exchange.com', 'texte', null, 'assistance', 'parametresGeneraux', "Email de l'assistance", false],
  ['affichage.langueDefaut', 'fr', 'texte', null, 'affichage', 'parametresGeneraux', 'Langue par défaut', false],
  ['affichage.deviseDefaut', 'USD', 'texte', null, 'affichage', 'parametresGeneraux', "Devise d'affichage par défaut", false],
  ['affichage.themeDefaut', 'systeme', 'texte', null, 'affichage', 'parametresGeneraux', 'Thème par défaut', false],
  ['fichiers.tailleMaxKycMo', 5, 'nombre', 'Mo', 'kyc', 'parametresGeneraux', "Taille maximale d'une photo d'identité", false],
  ['kyc.delaiCibleHeures', 24, 'duree', 'h', 'kyc', 'parametresGeneraux', 'Délai de vérification annoncé aux clients', false],
  ['mobile.versionMinimale', '1.0.0', 'texte', null, 'versions', 'versions', "Version minimale de l'application", false],
  ['mobile.miseAJourForcee', false, 'booleen', null, 'versions', 'versions', 'Mise à jour forcée', false],
  ['mobile.messageMiseAJour', 'Une nouvelle version est disponible.', 'texte', null, 'versions', 'versions', 'Message de mise à jour', false],
];

const parametres: Schemas['Parametres'] = {
  donnees: PARAMETRES.map(([cle, valeur, typeValeur, unite, groupe, section, libelle, estSensible, description], rang) => ({
    idParametre: String(rang + 1),
    ...{ cle, valeur, typeValeur, unite, groupe, section, libelle, estSensible },
    description: description ?? null,
    estPublic: true,
    version: 1,
    dateEffet: ilYA(30 * JOUR),
    modificateur: null,
  })),
};

const devise = (idDevise: string, code: string, nom: string, symbole: string, unitesParUsd: string | null) => ({
  ...{ idDevise, code, nom, symbole, unitesParUsd },
  decimales: 2,
  estActive: true,
  dateEffet: unitesParUsd && ilYA(2 * JOUR),
  auteur: unitesParUsd && 'Grace Mbuyi',
});
const devises: Schemas['DevisesGestion'] = {
  donnees: [
    devise('1', 'USD', 'Dollar américain', '$', '1'),
    devise('2', 'CDF', 'Franc congolais', 'FC', '2400'),
    devise('3', 'XAF', "Franc CFA (Afrique centrale)", 'FCFA', '600'),
    devise('4', 'XOF', "Franc CFA (Afrique de l'Ouest)", 'FCFA', '600'),
    devise('5', 'GNF', 'Franc guinéen', 'GNF', null),
  ],
};

const operateur = (
  idOperateurPays: string,
  code: string,
  nom: string,
  couleurMarque: string,
  numero: string | null,
): Pays['operateurs'][number] => ({
  ...{ idOperateurPays, idOperateur: idOperateurPays, code, nom, couleurMarque },
  montantMinimum: '10',
  montantMaximum: numero ? '1000' : null,
  instructionsPaiement: numero && 'Composez *501#, puis envoyez **{{montant}}** au {{numero_marchand}}.\n1. Gardez le SMS\n2. Saisissez la référence',
  estActif: numero !== null,
  ordreAffichage: Number(idOperateurPays),
  comptesMarchands: numero
    ? [{ idCompteMarchand: idOperateurPays, numero, nomTitulaire: 'Fold Company', seuilAlerte: '500', estActif: true }]
    : [],
});
const NOMS_PAYS = [
  ['cd', 'Congo (RDC)', '+243', 'CDF'],
  ['cg', 'Congo', '+242', 'XAF'],
  ['cm', 'Cameroun', '+237', 'XAF'],
  ['ga', 'Gabon', '+241', 'XAF'],
  ['ci', "Côte d'Ivoire", '+225', 'XOF'],
  ['sn', 'Sénégal', '+221', 'XOF'],
  ['bj', 'Bénin', '+229', 'XOF'],
  ['bf', 'Burkina Faso', '+226', 'XOF'],
  ['ml', 'Mali', '+223', 'XOF'],
  ['tg', 'Togo', '+228', 'XOF'],
  ['gn', 'Guinée', '+224', 'GNF'],
] as const;
const pays: Schemas['PaysGestion'] = {
  donnees: NOMS_PAYS.map(([codeIso2, nom, indicatifTelephonique, codeDevise], rang) => ({
    idPays: String(rang + 1),
    ...{ codeIso2, nom, indicatifTelephonique, codeDevise },
    region: 'afriqueCentrale',
    estActif: true,
    inscriptionsOuvertes: true,
    operateurs:
      rang === 0
        ? [
            operateur('1', 'airtel', 'Airtel Money', '#E40000', '0992004501'),
            operateur('2', 'orange', 'Orange Money', '#FF7900', '0842004502'),
            operateur('3', 'mpesa', 'M-Pesa', '#00A94F', '0812004503'),
            operateur('4', 'africell', 'Africell Money', '#7B2A8B', null),
          ]
        : [],
  })),
};

const crypto = (idCrypto: string, symbole: string, nom: string, decimales: number, services: boolean[]) => ({
  ...{ idCrypto, symbole, nom, decimales },
  achatActif: services[0] ?? false,
  venteActive: services[1] ?? false,
  depotActif: services[2] ?? false,
  retraitActif: services[3] ?? false,
  ordreAffichage: Number(idCrypto),
  identifiantCours: nom.toLowerCase(),
  reseaux: [],
});
const cryptos: Schemas['CryptosGestion'] = {
  donnees: [
    {
      ...crypto('1', 'USDT', 'Tether', 6, [true, true, true, true]),
      reseaux: [
        {
          ...{ idCryptoReseau: '1', idReseau: '1', code: 'TRC20', nom: 'Tron (TRC20)', confirmationsRequises: 19 },
          ...{ depotMinimum: '10', fraisRetraitReseau: '1', estActif: true, adresseContrat: null },
          adressesReserve: [
            {
              ...{ idAdresseReserve: '1', adresse: 'TXk9qLm4nV2sR8pWcD3fG7hJ1kLzAbCdEf', libelle: 'Réserve principale' },
              ...{ estActive: true, dateDerniereVerification: ilYA(20 * JOUR) },
            },
          ],
        },
        {
          ...{ idCryptoReseau: '2', idReseau: '2', code: 'BEP20', nom: 'BNB Smart Chain (BEP20)', confirmationsRequises: 15 },
          ...{ depotMinimum: '10', fraisRetraitReseau: '0.5', estActif: false, adresseContrat: null },
          adressesReserve: [],
        },
      ],
    },
    crypto('2', 'BTC', 'Bitcoin', 8, [true, true]),
    crypto('3', 'ETH', 'Ethereum', 8, [true, true]),
    crypto('4', 'BNB', 'BNB', 8, [true, true]),
    crypto('5', 'SOL', 'Solana', 8, [true]),
    crypto('6', 'TRX', 'Tron', 6, [true, true]),
  ],
};

const niveaux: Schemas['NiveauxGestion'] = {
  donnees: [
    ['0', 'Email vérifié', '100', '0'],
    ['1', 'Identité vérifiée', '2000', '1000'],
    ['2', 'Identité et justificatif de domicile', '10000', '5000'],
  ].map(([niveau = '', conditions = '', plafondAchatJourUsd = '', plafondRetraitJourUsdt = '']) => ({
    ...{ idNiveauVerification: niveau, niveau: Number(niveau), libelle: `Niveau ${niveau}` },
    ...{ conditions, plafondAchatJourUsd, plafondRetraitJourUsdt },
  })),
};

const modele = (
  idModeleMessage: string,
  code: string,
  canal: Schemas['ModeleMessage']['canal'],
  objet: string | null,
  contenu: string,
  variables: Schemas['ModeleMessage']['variables'],
  langue: 'fr' | 'en' = 'fr',
): Schemas['ModeleMessage'] => ({
  ...{ idModeleMessage, code, canal, langue, objet, contenu, variables },
  dateModification: ilYA(JOUR),
});
const PRENOM = { nom: 'prenom', exemple: 'Roland' };
const CODE = { nom: 'code', exemple: '482 913' };
const modeles: Schemas['ModelesMessages'] = {
  donnees: [
    modele('1', 'codeVerification', 'email', 'Votre code de vérification', 'Bonjour {{prenom}}, votre code est {{code}}. Il expire dans 10 minutes.', [PRENOM, CODE]),
    modele('2', 'codeVerification', 'email', 'Your verification code', 'Hello {{prenom}}, your code is {{code}}. It expires in 10 minutes.', [PRENOM, CODE], 'en'),
    modele('3', 'paiementEnVerification', 'push', 'Paiement en vérification', 'Commande {{reference}} : nous confirmons votre paiement.', [{ nom: 'reference', exemple: 'CE-48213' }]),
    modele('4', 'codeRetrait', 'sms', null, 'Congo Exchange : code de retrait {{code}}.', [CODE]),
  ],
};

const modification = (idModification: string, valeurs: Partial<Modification>): Modification => ({
  ...{ idModification, entite: 'parametres', idEntite: '9', nature: 'modification', section: 'reglesLimites' },
  libelle: 'Vente minimum',
  parametre: { cle: 'limites.vente.minimum', typeValeur: 'montant', unite: 'USDT' },
  avant: { valeur: '5' },
  apres: { valeur: '10' },
  motif: 'Réduire les petites opérations',
  statut: 'enAttente',
  demandeur: { idMembre: '2', nom: 'Grace Mbuyi' },
  approbateur: null,
  motifRefus: null,
  idModificationRestauree: null,
  estRestaurable: false,
  dateCreation: ilYA(130),
  dateDecision: null,
  ...valeurs,
});
export const enAttente: Modification[] = [
  modification('31', {}),
  modification('30', {
    ...{ entite: 'devises', idEntite: '2', section: 'tauxFrais', libelle: 'Franc congolais (CDF)', parametre: null },
    ...{ avant: { unitesParUsd: '2400' }, apres: { unitesParUsd: '2450' }, motif: 'Taux du marché' },
    demandeur: { idMembre: '1', nom: 'Jonas Kabila' },
  }),
];
const decidees: Modification[] = [
  modification('29', {
    ...{ statut: 'appliquee', estRestaurable: true, avant: { valeur: '3' }, dateDecision: ilYA(3 * JOUR) },
    apres: { valeur: '5' },
    approbateur: { idMembre: '1', nom: 'Jonas Kabila' },
  }),
  modification('28', {
    ...{ entite: 'cryptoReseaux', idEntite: '2', nature: 'creation', section: 'cryptosReseaux', statut: 'appliquee' },
    ...{ libelle: 'USDT · BEP20', parametre: null, avant: {}, apres: { idCrypto: '1', idReseau: '2', depotMinimum: '10' } },
    ...{ dateDecision: ilYA(9 * JOUR), approbateur: { idMembre: '1', nom: 'Jonas Kabila' } },
  }),
  modification('27', {
    ...{ statut: 'refusee', motifRefus: 'Trop élevé', dateDecision: ilYA(12 * JOUR), apres: { valeur: '50' } },
    approbateur: { idMembre: '1', nom: 'Jonas Kabila' },
  }),
];

/** Lectures des écrans de configuration, telles que l'API les renvoie à un Super administrateur. */
export const CONFIGURATION = {
  'GET /v1/configuration/parametres': { corps: parametres },
  'GET /v1/configuration/devises': { corps: devises },
  'GET /v1/configuration/pays': { corps: pays },
  'GET /v1/configuration/operateurs': {
    corps: {
      donnees: [
        { idOperateur: '1', code: 'airtel', nom: 'Airtel Money', couleurMarque: '#E40000' },
        { idOperateur: '9', code: 'mtn', nom: 'MTN MoMo', couleurMarque: '#FFCC00' },
      ],
    } satisfies Schemas['Operateurs'],
  },
  'GET /v1/configuration/cryptos': { corps: cryptos },
  'GET /v1/configuration/reseaux': {
    corps: {
      donnees: [
        { idReseau: '1', code: 'TRC20', nom: 'Tron (TRC20)', urlExplorateur: null },
        { idReseau: '2', code: 'BEP20', nom: 'BNB Smart Chain (BEP20)', urlExplorateur: null },
      ],
    } satisfies Schemas['Reseaux'],
  },
  'GET /v1/configuration/niveaux-verification': { corps: niveaux },
  'GET /v1/configuration/modeles-messages': { corps: modeles },
  'GET /v1/configuration/modifications': ({ adresse }: { adresse: URL }) => ({
    corps: {
      donnees: adresse.searchParams.get('statut') === 'enAttente' ? enAttente : [...enAttente, ...decidees],
      curseurSuivant: null,
    } satisfies Schemas['Modifications'],
  }),
};

/** Réponse à une demande : un réglage simple est appliqué, les autres attendent. */
export const creees = (statut: Modification['statut'], nombre = 1): Schemas['ModificationsCreees'] => ({
  donnees: Array.from({ length: nombre }, (_, rang) => modification(String(40 + rang), { statut })),
});
