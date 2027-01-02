import type { components } from '../../src/lib/api/schema';
import { ilYA, TRC20 } from './actifsSimules';
import { IMAGE } from './clientsSimules';
import { OPERATEURS } from './echangesSimules';

type Schemas = components['schemas'];
export type Ordre = Schemas['Ordre'];
export type Retrait = Schemas['Retrait'];
export type Envoi = Schemas['Envoi'];
type Etape = Ordre['etapes'][number];

const ADRESSE = 'TQn9Y2khEsLJW1ChVWFMSMeRDow5Kx7LpD';
const JOUR = 24 * 60;

const personne = (idUtilisateur: string, prenom: string, nom: string, estVerifie = true) => ({
  ...{ idUtilisateur, prenom, nom, estVerifie },
});
const ALINE = personne('21', 'Aline', 'Mukendi');
const JEAN = personne('33', 'Jean', 'Bahati');
const PATRICK = personne('26', 'Patrick', 'Kalala', false);
const DAVID = personne('23', 'David', 'Ngoy');
const ESTHER = personne('22', 'Esther', 'Safari');

export const JONAS = { idMembre: '1', nom: 'Jonas K.' };
export const GRACE = { idMembre: '7', nom: 'Grâce M.' };

const operateur = (code: string) => {
  const { nom, couleurMarque } = OPERATEURS.find((o) => o.code === code) ?? { nom: code, couleurMarque: null };
  return { code, nom, couleurMarque };
};

export const etapeSuivi = (statut: Etape['statut'], minutes: number, complement: Partial<Etape> = {}): Etape => ({
  ...{ statut, auteur: 'client', membre: null, commentaire: null, date: ilYA(minutes) },
  ...complement,
});

const synthese: Ordre['synthese'] = {
  dateInscription: '2026-03-12T09:00:00.000Z',
  ordresTermines: 14,
  ordresAnnules: 1,
  volumeUsd: '684',
};

const commun = {
  statut: 'paiementDeclare' as const,
  ...{ symbole: 'USDT', decimales: 6, reseau: TRC20, uniteFrais: 'USD', dateFin: null, motifEchec: null },
};

const ligneOrdre = (
  reference: string,
  type: 'achat' | 'vente',
  client: Ordre['client'],
  [montantCrypto, montantFiat, montantFrais, montantTotal]: [string, string, string, string],
  code: string,
  minutes: number,
  complement: Partial<Schemas['Ordres']['donnees'][number]> = {},
): Schemas['Ordres']['donnees'][number] => ({
  ...commun,
  ...{ reference, type, client, montantCrypto, montantFiat, montantFrais, montantTotal },
  ...{ codeDevise: 'USD', operateur: operateur(code), numeroMasque: '+243 •••• 412' },
  ...{ dateCreation: ilYA(minutes + 4), dateArrivee: ilYA(minutes) },
  ...{ viaPortefeuille: false, cryptosRecues: false, assigneA: null },
  ...complement,
});

/** Relue à chaque appel : les attentes restent justes même à la fin d'une longue série. */
const lireFile = () => [
  ligneOrdre('CE-48213', 'achat', ALINE, ['50', '50', '2.5', '52.5'], 'airtel', 34),
  ligneOrdre('CE-48214', 'vente', JEAN, ['120', '116.4', '3.6', '120'], 'mpesa', 18, { cryptosRecues: true }),
  ligneOrdre('CE-48216', 'achat', PATRICK, ['25', '25', '1.25', '26.25'], 'orange', 6),
  ligneOrdre('CE-48217', 'achat', DAVID, ['0.0011', '49.33', '2.47', '51.8'], 'airtel', 4, { symbole: 'BTC' }),
];
const [achatEnFile, venteEnFile] = lireFile();

/** Achat à traiter, vers une adresse externe. */
export const achat = {
  ...achatEnFile,
  ...{ coursApplique: '1', pourcentageFrais: '5', adresse: ADRESSE, txid: null, lienExplorateur: null, synthese },
  etapes: [etapeSuivi('initie', 38), etapeSuivi('enAttentePaiement', 38), etapeSuivi('paiementDeclare', 34)],
  ...{ numero: '+243970000412', titulaire: 'Aline Mukendi', numeroMarchand: '+243990000210' },
  ...{ idTransaction: 'MP260603.0915', dateDeclaration: ilYA(34), preuvePresente: true },
  ...{ confirmations: null, confirmationsRequises: 19, doublons: [] },
  controles: [
    { code: 'paiementRecu', libelle: 'Paiement reçu sur le compte marchand Airtel Money', estValide: false },
    { code: 'montantExact', libelle: 'Montant exact (52,50 USD)', estValide: false },
    { code: 'numeroIdentique', libelle: 'Numéro payeur identique au numéro déclaré', estValide: false },
    { code: 'adresseValide', libelle: 'Adresse de réception valide (TRC20)', estValide: false },
  ],
} as Ordre;

export const vente = {
  ...achat,
  ...venteEnFile,
  statut: 'enVerification',
  assigneA: JONAS,
  ...{
    adresse: 'TVxcwrPq5uB1yGd8kFh2nZs7jLeb3f5VaM',
    txid: '5e1c09'.padEnd(58, 'a') + 'c7a90f',
    titulaire: 'Jean Bahati',
  },
  ...{ pourcentageFrais: '3', confirmations: 19, idTransaction: null, dateDeclaration: null, preuvePresente: false },
  lienExplorateur: 'https://tronscan.org/#/transaction/5e1c09',
  etapes: [
    etapeSuivi('initie', 40),
    etapeSuivi('enAttentePaiement', 40),
    etapeSuivi('paiementDeclare', 33),
    etapeSuivi('enVerification', 18, { auteur: 'membre', membre: 'Jonas K.' }),
  ],
  controles: [
    { code: 'cryptosRecues', libelle: "120,00 USDT reçus sur l'adresse de la vente", estValide: true },
    { code: 'confirmations', libelle: '19 confirmations sur le réseau Tron (TRC20)', estValide: true },
    { code: 'nomIdentique', libelle: 'Nom du compte Mobile Money identique au profil', estValide: true },
    { code: 'paiementEffectue', libelle: 'Paiement Mobile Money effectué', estValide: false },
  ],
} as Ordre;

const ligneRetrait = (
  reference: string,
  client: Ordre['client'],
  montantCrypto: string,
  minutes: number,
  validations: Retrait['validations'] = [],
  complement: Partial<Retrait> = {},
): Schemas['Retraits']['donnees'][number] => ({
  ...commun,
  ...{ reference, client, montantCrypto, statut: 'enVerification', montantFrais: '3', uniteFrais: 'USDT' },
  ...{ montantTotal: montantCrypto, valeurUsd: montantCrypto, montantEnvoye: String(Number(montantCrypto) - 3) },
  ...{ adresse: ADRESSE, exigeSuperAdmin: Number(montantCrypto) > 1000, validations },
  ...{ dateCreation: ilYA(minutes + 1), dateArrivee: ilYA(minutes) },
  ...complement,
});

const validation = (membre: typeof JONAS, minutes: number) => ({ ...membre, date: ilYA(minutes) });
const RETRAITS = [
  ligneRetrait('CE-48195', PATRICK, '1200', 25 * 60),
  ligneRetrait('CE-48199', ALINE, '45', 3 * 60),
  ligneRetrait('CE-48201', ESTHER, '300', 9 * 60, [validation(GRACE, 60)]),
];
const A_ENVOYER = ligneRetrait('CE-48190', JEAN, '80', 5 * 60, [validation(GRACE, 90), validation(JONAS, 30)], {
  statut: 'enTraitement',
});

const detaillerRetrait = (ligne: Schemas['Retraits']['donnees'][number]): Retrait => ({
  ...ligne,
  ...{ coursApplique: '1', pourcentageFrais: '1', txid: null, lienExplorateur: null, synthese },
  ...{ etapes: [], dateConfirmationCode: ligne.dateArrivee },
});
export const retrait = detaillerRetrait(RETRAITS[1] ?? A_ENVOYER);
export const retraitValideUneFois = detaillerRetrait(RETRAITS[2] ?? A_ENVOYER);
export const retraitAEnvoyer = detaillerRetrait(A_ENVOYER);

const ligneEnvoi = (
  reference: string,
  client: Ordre['client'],
  destinataire: Ordre['client'],
  montant: number,
  minutes: number,
  estBloque = false,
): Schemas['Envois']['donnees'][number] => ({
  ...commun,
  ...{ reference, client, destinataire, estBloque, reseau: null, statut: estBloque ? 'enVerification' : 'termine' },
  ...{ montantCrypto: String(montant), montantFrais: String(montant * 0.02), uniteFrais: 'USDT' },
  ...{ montantTotal: String(montant * 1.02), dateCreation: ilYA(minutes), dateArrivee: ilYA(minutes) },
  dateFin: estBloque ? null : ilYA(minutes),
});

const ENVOIS = [
  ligneEnvoi('CE-48245', ALINE, JEAN, 20, 40),
  ligneEnvoi('CE-48236', DAVID, ESTHER, 500, 200, true),
  ligneEnvoi('CE-48201', PATRICK, ALINE, 5, JOUR),
];
export const envoiBloque: Envoi = {
  ...(ENVOIS[1] ?? ligneEnvoi('CE-48236', DAVID, ESTHER, 500, 200, true)),
  ...{ coursApplique: '1', pourcentageFrais: '2', adresse: null, txid: null, lienExplorateur: null },
  ...{ synthese, etapes: [], message: 'Pour le loyer' },
};

export const resumeOrdres: Schemas['ResumeOrdres'] = {
  ...{ aTraiter: 12, aMoi: 3, enRetard: 3, traites: 64 },
  ...{ delaiMoyenMinutes: 11, delaiMoyenVeilleMinutes: 14, delaiCibleMinutes: 30 },
};

const page = <T>(donnees: T[]) => ({ corps: { donnees, curseurSuivant: null } });

export const SUIVI = {
  'GET /v1/ordres': ({ adresse }: { adresse: URL }) => {
    const lire = (nom: string) => adresse.searchParams.get(nom);
    const type = lire('type');
    const recherche = lire('recherche')?.toLowerCase() ?? '';
    if (lire('vue') === 'traites') return page([]);
    return page(
      lireFile().filter(
        (ordre) =>
          (!type || ordre.type === type) &&
          (!lire('operateur') || ordre.operateur?.code === lire('operateur')) &&
          `${ordre.reference} ${ordre.client.nom}`.toLowerCase().includes(recherche),
      ),
    );
  },
  'GET /v1/ordres/resume': { corps: resumeOrdres },
  'GET /v1/ordres/CE-48213': { corps: achat },
  'GET /v1/ordres/CE-48214': { corps: vente },
  'GET /v1/ordres/CE-48213/preuve': { image: IMAGE },
  'GET /v1/retraits': ({ adresse }: { adresse: URL }) => {
    const vue = adresse.searchParams.get('vue');
    return page(vue === 'aEnvoyer' ? [A_ENVOYER] : vue === 'traites' ? [] : RETRAITS);
  },
  'GET /v1/retraits/resume': {
    corps: { aApprouver: 3, aEnvoyer: 1, seuilSuperAdmin: '1000' } satisfies Schemas['ResumeRetraits'],
  },
  'GET /v1/retraits/CE-48199': { corps: retrait },
  'GET /v1/retraits/CE-48201': { corps: retraitValideUneFois },
  'GET /v1/retraits/CE-48190': { corps: retraitAEnvoyer },
  'GET /v1/envois': ({ adresse }: { adresse: URL }) =>
    page(ENVOIS.filter(({ estBloque }) => estBloque || adresse.searchParams.get('vue') !== 'bloques')),
  'GET /v1/envois/resume': {
    corps: {
      ...{ nombre: 46, volumeUsd: '1284', fraisUsd: '25.68', bloques: 1, seuilControle: '300' },
    } satisfies Schemas['ResumeEnvois'],
  },
  'GET /v1/envois/CE-48236': { corps: envoiBloque },
};
