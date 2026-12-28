import type { components } from '../../src/lib/api/schema';

type Schemas = components['schemas'];
type Marche = Schemas['Marches']['donnees'][number];
type Operation = Schemas['Operations']['donnees'][number];

export const ilYA = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
const JOUR = 24 * 60;

const marche = (
  symbole: string,
  nom: string,
  prixUsd: string,
  variation24h: string,
  volume24hUsd: string,
  complement: Partial<Marche> = {},
): Marche => ({
  ...{ symbole, nom, decimales: 8, prixUsd, variation24h, volume24hUsd, dateCours: ilYA(0.2) },
  ...{ achatActif: true, venteActive: true, depotActif: true, retraitActif: true },
  courbe7j: Array.from({ length: 28 }, (_, i) =>
    String(Number(prixUsd) * (1 + Math.sin(i / 2) / 50 + (Number(variation24h) * i) / 1000)),
  ),
  ...complement,
});

export const marches: Schemas['Marches'] = {
  donnees: [
    marche('BTC', 'Bitcoin', '44822', '-0.73', '28400000000'),
    marche('ETH', 'Ethereum', '1428.8', '1.61', '11200000000'),
    marche('USDT', 'Tether', '1', '-0.03', '61000000000'),
    marche('BNB', 'BNB', '430.66', '-0.91', '1900000000'),
    marche('SOL', 'Solana', '55.62', '-0.37', '2300000000', {
      ...{ achatActif: false, venteActive: false, depotActif: false, retraitActif: false },
    }),
    marche('TRX', 'Tron', '0.279912', '0.28', '600000000'),
  ],
};

const actif = (symbole: string, nom: string, disponible: string, prixUsd: string, valeur: string) => ({
  ...{ symbole, nom, decimales: 8, disponible, enAttente: '0', prixUsd, dateCours: ilYA(0.2), valeur },
});

export const portefeuille: Schemas['Portefeuille'] = {
  codeDevise: 'USD',
  valeurTotale: '100',
  variation24h: '-0.03',
  estComplete: true,
  equivalentLocal: { codeDevise: 'CDF', valeurTotale: '240000' },
  gainsParrainage: { codeDevise: 'USD', montant: '4.15', nombreFilleuls: 83 },
  actifs: [
    { ...actif('USDT', 'Tether', '100', '1', '100'), enAttente: '30' },
    actif('BTC', 'Bitcoin', '0', '44822', '0'),
    actif('ETH', 'Ethereum', '0', '1428.8', '0'),
    actif('TRX', 'Tron', '0', '0.279912', '0'),
  ],
};

export const TRC20 = { code: 'TRC20', nom: 'Tron (TRC20)' };

const operation = (
  reference: string,
  type: Operation['type'],
  statut: Operation['statut'],
  minutes: number,
  complement: Partial<Operation> = {},
): Operation => ({
  ...{ reference, type, statut, symbole: 'USDT', decimales: 6, reseau: null, cible: null, tiers: null },
  ...{ montantCrypto: '50', montantFiat: null, codeDevise: null, montantFrais: '1', uniteFrais: 'USDT' },
  ...{ montantTotal: '51', motifEchec: null, dateCreation: ilYA(minutes), dateExpiration: null },
  ...{ montantRecu: complement.montantCrypto ?? '50', uniteRecue: complement.symbole ?? 'USDT', estRecu: false },
  ...complement,
});

const enDollars = (montantFiat: string, montantFrais: string, montantTotal: string) => ({
  ...{ codeDevise: 'USD', uniteFrais: 'USD', montantFiat, montantFrais, montantTotal },
});

export const OPERATIONS: Operation[] = [
  operation('CE-48213', 'achat', 'enVerification', 1, { tiers: 'Airtel Money', ...enDollars('50', '2.5', '52.5') }),
  operation('CE-48102', 'depot', 'confirme', 4 * JOUR, { montantCrypto: '100', reseau: TRC20 }),
  operation('CE-47990', 'vente', 'termine', 5 * JOUR, {
    ...{ montantCrypto: '10', tiers: 'Airtel Money' },
    ...enDollars('9.7', '0.3', '10'),
  }),
  operation('CE-47811', 'achat', 'annule', 7 * JOUR, { tiers: 'M-Pesa', ...enDollars('114.29', '5.71', '120') }),
  operation('CE-47702', 'conversion', 'termine', 9 * JOUR, {
    ...{ montantCrypto: '10', cible: { symbole: 'BTC', decimales: 8, montant: '0.00022087' } },
  }),
  operation('CE-47560', 'retrait', 'enTraitement', 12 * JOUR, { montantCrypto: '30', reseau: TRC20 }),
  operation('CE-47431', 'envoi', 'termine', 14 * JOUR, { montantCrypto: '20', tiers: 'Marie K.', montantFrais: '0.4' }),
  operation('CE-47302', 'achat', 'echoue', 16 * JOUR, {
    ...{ symbole: 'BTC', tiers: 'Orange Money', motifEchec: 'Paiement non reçu' },
    ...enDollars('52.38', '2.62', '55'),
  }),
  ...Array.from({ length: 16 }, (_, i) =>
    operation(`CE-${47200 - i}`, 'depot', 'confirme', (20 + i) * JOUR, { reseau: TRC20 }),
  ),
];

export const detail = (reference: string, complement: Partial<Schemas['Operation']>): Schemas['Operation'] => {
  const resume = OPERATIONS.find((o) => o.reference === reference);
  if (!resume) throw new Error(`Opération simulée inconnue : ${reference}`);
  return {
    ...resume,
    ...{ pourcentageFrais: '5', coursApplique: '1', tauxConversion: null, numeroMasque: null, adresse: null },
    ...{ txid: null, lienExplorateur: null, confirmations: null, confirmationsRequises: null, message: null },
    ...{ viaPortefeuille: null, paiement: null, dateFin: null, etapes: [] },
    ...complement,
  };
};

export const etape = (statut: Operation['statut'], minutes: number) => ({
  ...{ statut, auteur: 'client' as const, commentaire: null, date: ilYA(minutes) },
});

/** Répond comme l'API : filtres simples, pages par curseur. */
function lister({ adresse }: { adresse: URL }) {
  const lire = (nom: string) => adresse.searchParams.get(nom);
  const [types, statuts, recherche, debut] = [lire('type'), lire('statut'), lire('recherche'), lire('dateDebut')];
  const trouvees = OPERATIONS.filter(
    ({ type, statut, reference, symbole, dateCreation }) =>
      (!types || types.split(',').includes(type)) &&
      (!statuts || statuts.split(',').includes(statut)) &&
      (!debut || dateCreation >= debut) &&
      (!recherche || reference.startsWith(recherche.toUpperCase()) || symbole === recherche.toUpperCase()),
  );
  const depart = Number(lire('curseur') ?? 0);
  const fin = depart + Number(lire('limite') ?? 20);
  return {
    corps: {
      donnees: trouvees.slice(depart, fin),
      total: trouvees.length,
      curseurSuivant: fin < trouvees.length ? String(fin) : null,
    } satisfies Schemas['Operations'],
  };
}

const devise = (code: string, nom: string, symbole: string, decimales: number, unitesParUsd: string | null) => ({
  ...{ code, nom, symbole, decimales, unitesParUsd },
});

export const ACTIFS = {
  'GET /v1/marches': { corps: marches },
  'GET /v1/marches/ETH': {
    corps: {
      ...marche('ETH', 'Ethereum', '1428.8', '1.61', '11200000000'),
      ...{ capitalisationUsd: '171900000000', rangCapitalisation: 2, plusHaut24hUsd: '1452.1', plusBas24hUsd: '1401.36' },
    } satisfies Schemas['Marche'],
  },
  'GET /v1/marches/ETH/historique': {
    corps: {
      donnees: Array.from({ length: 84 }, (_, i) => ({
        date: ilYA((84 - i) * 120),
        prixUsd: String(1380 + i * 0.6 + Math.sin(i / 5) * 12),
      })),
    } satisfies Schemas['HistoriqueCours'],
  },
  'GET /v1/favoris': { corps: { donnees: ['BTC', 'ETH'] } satisfies Schemas['Favoris'] },
  'GET /v1/portefeuille': { corps: portefeuille },
  'GET /v1/devises': {
    corps: {
      donnees: [
        devise('USD', 'Dollar américain', '$', 2, '1'),
        devise('CDF', 'Franc congolais', 'FC', 0, '2400'),
        devise('GNF', 'Franc guinéen', 'FG', 0, null),
      ],
    } satisfies Schemas['ListeDevises'],
  },
  'GET /v1/operations': lister,
  'GET /v1/operations/CE-48213': {
    corps: detail('CE-48213', {
      ...{ numeroMasque: '+243 •••• 412', reseau: TRC20, adresse: 'TQn9Y2khEsLJW1ChVWFMSMeRDow5Kx7LpD' },
      etapes: [etape('initie', 9), etape('paiementDeclare', 5), etape('enVerification', 1)],
    }),
  },
  'GET /v1/operations/CE-47302': {
    corps: detail('CE-47302', { etapes: [etape('initie', 16 * JOUR), etape('echoue', 16 * JOUR - 20)] }),
  },
};
