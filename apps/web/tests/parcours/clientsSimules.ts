import type { components } from '../../src/lib/api/schema';
import { OPERATIONS } from './actifsSimules';

type Schemas = components['schemas'];

/** Image PNG unie de 8 x 5 pixels : le navigateur l'affiche comme une vraie photo. */
export const IMAGE = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAgAAAAFCAIAAAD38zoCAAAAEUlEQVR42mOYv+UCVsRABwkA181VeUgQH84AAAAASUVORK5CYII=',
  'base64',
);

const ilYA = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
const HEURE = 60;
const RDC = { codeIso2: 'cd', nom: 'Congo (RDC)' };

export const identite: Schemas['Identite'] = { niveau: 0, etat: 'nonVerifiee', demande: null };
export const demande: NonNullable<Schemas['Identite']['demande']> = {
  typeDocument: 'carteElecteur',
  niveauDemande: 1,
  statut: 'enAttente',
  motif: null,
  dateSoumission: ilYA(2 * HEURE),
  dateDecision: null,
};

const ligne = (
  idVerificationIdentite: string,
  [prenom, nom]: [string, string],
  typeDocument: Schemas['VerificationIdentite']['typeDocument'],
  heures: number,
): Schemas['VerificationsIdentite']['donnees'][number] => ({
  ...demande,
  idVerificationIdentite,
  typeDocument,
  dateSoumission: ilYA(heures * HEURE),
  client: { idUtilisateur: idVerificationIdentite, prenom, nom },
  pays: RDC,
  examinateur: null,
});

const file = [
  ligne('31', ['Sarah', 'Byamungu'], 'carteElecteur', 26),
  ligne('32', ['Grâce', 'Mapendo'], 'permisConduire', 9),
  ligne('33', ['Jean', 'Bahati'], 'passeport', 2),
];

export const verification: Schemas['VerificationIdentite'] = {
  ...ligne('31', ['Sarah', 'Byamungu'], 'carteElecteur', 26),
  nomDeclare: 'Sarah Byamungu',
  nomProfil: 'Sarah Byamungu',
  dateNaissance: '1995-04-18',
  faces: ['recto', 'verso', 'selfie'],
  controlesAttendus: ['documentValide', 'nomIdentique', 'visageIdentique', 'clientMajeur'],
  controles: null,
};

const client = (
  idUtilisateur: string,
  [prenom, nom]: [string, string],
  etatIdentite: Schemas['Client']['etatIdentite'],
  volumeUsd: string,
  statut: Schemas['Client']['statut'] = 'actif',
): Schemas['Clients']['donnees'][number] => ({
  idUtilisateur,
  prenom,
  nom,
  emailMasque: `${prenom.charAt(0).toLowerCase()}•••••@exemple.com`,
  pays: RDC,
  etatIdentite,
  statut,
  volumeUsd,
  nombreOrdres: 14,
});

const clients = [
  client('21', ['Aline', 'Mukendi'], 'verifiee', '684'),
  client('33', ['Jean', 'Bahati'], 'enAttente', '120'),
  client('22', ['Esther', 'Safari'], 'nonVerifiee', '0'),
  client('23', ['David', 'Ngoy'], 'refusee', '55', 'suspendu'),
  client('24', ['Roland', 'Rugenge'], 'documentDemande', '2140.5'),
];

export const fiche: Schemas['Client'] = {
  ...client('21', ['Aline', 'Mukendi'], 'verifiee', '684'),
  telephoneMasque: '+243 •••• 412',
  niveauVerification: 1,
  motifSuspension: null,
  parrain: { idUtilisateur: '24', nom: 'Roland R.' },
  dateInscription: '2026-03-12T09:00:00.000Z',
  dateDerniereConnexion: ilYA(5),
  gainsParrainage: { codeDevise: 'USD', montant: '0.35' },
  soldes: [{ symbole: 'USDT', disponible: '12.4', enAttente: '0' }],
};

export const notes: Schemas['NotesClient'] = {
  donnees: [
    {
      idNoteInterne: '5',
      auteur: 'Grâce M.',
      contenu: 'Client joint par WhatsApp pour un paiement en double, remboursé.',
      dateCreation: '2026-05-28T10:00:00.000Z',
    },
  ],
  curseurSuivant: null,
};

const image = { image: IMAGE };

export const CLIENTS = {
  'GET /v1/identite': { corps: identite },
  'GET /v1/verifications-identite': ({ adresse }: { adresse: URL }) => {
    const estTraitee = adresse.searchParams.get('etat') === 'traitees';
    const idClient = adresse.searchParams.get('idUtilisateur');
    const traitee = {
      ...ligne('30', ['Aline', 'Mukendi'], 'carteElecteur', 90),
      statut: 'validee' as const,
      dateDecision: ilYA(80 * HEURE),
      examinateur: 'Jonas Kabila',
    };
    const donnees = estTraitee ? [traitee] : idClient ? [] : file;
    return { corps: { donnees, curseurSuivant: null } satisfies Schemas['VerificationsIdentite'] };
  },
  'GET /v1/verifications-identite/resume': {
    corps: {
      enAttente: 3,
      delaiMoyenMinutes: 380,
      delaiCibleHeures: 24,
      valideesAujourdhui: 21,
      refuseesAujourdhui: 3,
    } satisfies Schemas['ResumeVerificationsIdentite'],
  },
  'GET /v1/verifications-identite/31': { corps: verification },
  'GET /v1/verifications-identite/31/images/recto': image,
  'GET /v1/verifications-identite/31/images/verso': image,
  'GET /v1/verifications-identite/31/images/selfie': image,
  'GET /v1/clients': ({ adresse }: { adresse: URL }) => {
    const recherche = adresse.searchParams.get('recherche')?.toLowerCase() ?? '';
    const etat = adresse.searchParams.get('etat');
    const donnees = clients.filter(
      ({ nom, statut }) => nom.toLowerCase().startsWith(recherche) && (etat !== 'suspendus' || statut === 'suspendu'),
    );
    return { corps: { donnees, total: donnees.length, curseurSuivant: null } satisfies Schemas['Clients'] };
  },
  'GET /v1/clients/21': { corps: fiche },
  'GET /v1/clients/21/operations': {
    corps: { donnees: OPERATIONS, total: OPERATIONS.length, curseurSuivant: null } satisfies Schemas['Operations'],
  },
  'GET /v1/clients/21/connexions': {
    corps: {
      donnees: [
        {
          idTentative: '9',
          date: ilYA(5),
          estReussie: true,
          motifEchec: null,
          adresseIpMasquee: '41.243.•••.12',
          nomAppareil: 'Chrome · Windows',
          ville: null,
        },
        {
          idTentative: '8',
          date: ilYA(7),
          estReussie: false,
          motifEchec: 'motDePasse',
          adresseIpMasquee: '41.243.•••.12',
          nomAppareil: null,
          ville: null,
        },
      ],
      curseurSuivant: null,
    } satisfies Schemas['ConnexionsClient'],
  },
  'GET /v1/clients/21/notes': { corps: notes },
};
