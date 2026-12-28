import type { components } from '../../src/lib/api/schema';
import { detail, etape, ilYA, TRC20 } from './actifsSimules';

type Schemas = components['schemas'];
export type Operation = Schemas['Operation'];
type Compte = Schemas['ComptesMobileMoney']['donnees'][number];

export const OPERATEURS: Schemas['ListePays']['donnees'][number]['operateurs'] = [
  { code: 'airtel', nom: 'Airtel Money', couleurMarque: '#E40000', montantMinimum: '1', montantMaximum: '2500' },
  { code: 'orange', nom: 'Orange Money', couleurMarque: '#FF7900', montantMinimum: '1', montantMaximum: '2500' },
  { code: 'mpesa', nom: 'M-Pesa', couleurMarque: '#E60000', montantMinimum: '1', montantMaximum: '2500' },
];

export const compteMobileMoney = (
  id: string,
  code: string,
  numeroMasque: string,
  estParDefaut: boolean,
  complement: Partial<Compte> = {},
): Compte => {
  const operateur = OPERATEURS.find((o) => o.code === code);
  return {
    idCompteMobileMoney: id,
    operateur: { code, nom: operateur?.nom ?? code, couleurMarque: operateur?.couleurMarque ?? null },
    numeroMasque,
    ...{ nomTitulaire: 'Roland Rugenge', estParDefaut, estVerifie: false, estDisponible: true },
    ...complement,
  };
};

export const COMPTES = [
  compteMobileMoney('1', 'airtel', '+243 •••• 412', true),
  compteMobileMoney('2', 'orange', '+243 •••• 018', false),
];

const crypto = (
  symbole: string,
  nom: string,
  reseaux: Schemas['ListeCryptos']['donnees'][number]['reseaux'] = [],
  ouverte = true,
) => ({
  ...{ symbole, nom, decimales: symbole === 'USDT' ? 6 : 8, reseaux },
  ...{ achatActif: ouverte, venteActive: ouverte, depotActif: ouverte, retraitActif: ouverte },
});

const PRIX: Record<string, number> = { USDT: 1, BTC: 44822, ETH: 1428.8 };
const arrondir = (valeur: number) => String(Number(valeur.toFixed(6)));

/** Même calcul que l'API, assez juste pour des montants d'essai. */
export function coter({ adresse }: { adresse: URL }) {
  const lire = (nom: string) => adresse.searchParams.get(nom);
  const type = lire('type') as Schemas['Cotation']['type'];
  const symbole = lire('symbole') ?? 'USDT';
  const cible = lire('symboleCible');
  const montant = Number(lire('montant'));
  const cours = PRIX[symbole] ?? 1;
  const pourcentage = { achat: 5, vente: 3, conversion: 1, envoi: 2, retrait: 1 }[type];
  const estFiat = type === 'achat' || type === 'vente';
  const base = estFiat ? (type === 'achat' ? montant : montant * cours) : montant;
  const frais = Math.max((base * pourcentage) / 100, type === 'retrait' ? 1 : 0);
  const taux = cible ? cours / (PRIX[cible] ?? 1) : null;
  const total = { achat: base + frais, vente: montant, conversion: montant, envoi: montant + frais, retrait: montant };
  const recu = {
    achat: montant / cours,
    vente: base - frais,
    conversion: (montant - frais) * (taux ?? 1),
    envoi: montant,
    retrait: montant - frais,
  };
  return {
    corps: {
      ...{ type, symbole, symboleCible: cible, reseau: lire('reseau') },
      montantCrypto: arrondir(type === 'achat' ? recu.achat : montant),
      montantFiat: estFiat ? arrondir(type === 'achat' ? montant : recu.vente) : null,
      ...{ coursApplique: String(cours), dateCours: ilYA(0.2), tauxConversion: taux === null ? null : String(taux) },
      ...{
        pourcentageFrais: String(pourcentage),
        montantFrais: arrondir(frais),
        uniteFrais: estFiat ? 'USD' : symbole,
      },
      ...{ montantTotal: arrondir(total[type]), uniteTotal: type === 'achat' ? 'USD' : symbole },
      ...{ montantRecu: arrondir(recu[type]), uniteRecue: type === 'vente' ? 'USD' : (cible ?? symbole) },
    } satisfies Schemas['Cotation'],
  };
}

const ADRESSE = 'TQn9Y2khEsLJW1ChVWFMSMeRDow5Kx7LpD';
const dans = (minutes: number) => ilYA(-minutes);

/** Opérations qui attendent quelque chose du client, ou de l'équipe. */
export const EN_COURS = {
  achat: detail('CE-48213', {
    ...{ reference: 'CE-48300', statut: 'enAttentePaiement', dateExpiration: dans(14.7) },
    ...{ numeroMasque: '+243 •••• 412', etapes: [etape('initie', 0.3), etape('enAttentePaiement', 0.3)] },
    paiement: {
      ...{ numeroMarchand: '+243990000210', titulaire: 'Fold Company SARL', idTransaction: null, preuveEnvoyee: false },
      instructions:
        'Composez *501#, puis envoyez **{{montant}}** au {{numero_marchand}}.\n1. Gardez le SMS\n2. Revenez ici',
    },
  }),
  vente: detail('CE-47990', {
    ...{ reference: 'CE-48301', statut: 'enAttentePaiement', dateExpiration: dans(28.6), pourcentageFrais: '3' },
    ...{ montantRecu: '9.7', uniteRecue: 'USD', viaPortefeuille: false, numeroMasque: '+243 •••• 412' },
    ...{ montantTotal: '10', reseau: TRC20, adresse: ADRESSE, confirmations: 0, confirmationsRequises: 19 },
    etapes: [etape('initie', 1), etape('enAttentePaiement', 1)],
  }),
  retrait: detail('CE-47560', {
    ...{ reference: 'CE-48302', statut: 'initie', dateCreation: ilYA(0.1), pourcentageFrais: '1', montantTotal: '30' },
    ...{ montantRecu: '29', adresse: 'TXa4FmHwLrZ3nW8vJcQp6tYb1kDs92KcVb', etapes: [etape('initie', 0.1)] },
  }),
} satisfies Record<string, Operation>;

export const ECHANGES = {
  'GET /v1/cryptos': {
    corps: {
      donnees: [
        crypto('USDT', 'Tether', [
          { ...TRC20, confirmationsRequises: 19, depotMinimum: '10', fraisRetraitReseau: '1', estActif: true },
          {
            ...{ code: 'BEP20', nom: 'BNB Smart Chain (BEP20)', confirmationsRequises: 15 },
            ...{ depotMinimum: '10', fraisRetraitReseau: '1', estActif: false },
          },
        ]),
        crypto('BTC', 'Bitcoin'),
        crypto('ETH', 'Ethereum'),
        crypto('SOL', 'Solana', [], false),
      ],
    } satisfies Schemas['ListeCryptos'],
  },
  'GET /v1/cotations': coter,
  'GET /v1/comptes-mobile-money': { corps: { donnees: COMPTES } satisfies Schemas['ComptesMobileMoney'] },
  'GET /v1/operations/destinataires': {
    corps: {
      donnees: [
        { nom: 'Marie K.', email: 'marie.k@exemple.com', estVerifie: true },
        { nom: 'Paul M.', email: 'paul.m@exemple.com', estVerifie: false },
      ],
    } satisfies Schemas['Destinataires'],
  },
  'GET /v1/operations/CE-48300': { corps: EN_COURS.achat },
  'GET /v1/operations/CE-48301': { corps: EN_COURS.vente },
  'GET /v1/operations/CE-48302': { corps: EN_COURS.retrait },
};
