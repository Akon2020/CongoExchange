import type { components } from '@/services/api/schema';
import { coffre } from '@/services/coffre';
import { ouvrirSession } from '@/services/session';
import { ACTIFS } from './actifsSimules';
import { ECHANGES, OPERATEURS } from './echangesSimules';

type Schemas = components['schemas'];
type Reponse = [statut: number, corps?: unknown];
export interface Appel {
  route: string;
  adresse: URL;
  corps: Record<string, unknown> | undefined;
  /** Contenu brut, pour une photo. */
  image: Uint8Array | undefined;
  enTetes: Record<string, string>;
}
export type Routes = Record<string, Reponse | ((appel: Appel) => Reponse | Promise<Reponse>)>;

const PARAMETRES = {
  'motDePasse.longueurMinimaleClient': 8,
  'sessions.inactiviteClientMinutes': 15,
  'retraits.codeConfirmation': true,
  'kyc.delaiCibleHeures': 24,
  'codes.delaiRenvoiSecondes': 60,
  'limites.achat.minimum': '10',
  'ordres.delaiPaiementMinutes': 15,
  'frais.retrait.minimum': '1',
  'retraits.delaiAnnonce': '24 à 48 h',
  'assistance.email': 'aide@exemple.test',
  'assistance.whatsapp': '',
};

/** Configuration publique, avec les réglages propres à un test. */
export const configuration = (
  parametres: Record<string, unknown> = {},
  versionsMobiles: Schemas['ConfigurationPublique']['versionsMobiles'] = { android: null, ios: null },
): Reponse => [200, { parametres: { ...PARAMETRES, ...parametres }, versionsMobiles }];

export const PAYS: Schemas['ListePays'] = {
  donnees: [
    { codeIso2: 'cd', nom: 'Congo (RDC)', indicatifTelephonique: '+243', region: 'afriqueCentrale', codeDevise: 'CDF', inscriptionsOuvertes: true, operateurs: OPERATEURS },
    { codeIso2: 'cm', nom: 'Cameroun', indicatifTelephonique: '+237', region: 'afriqueCentrale', codeDevise: 'XAF', inscriptionsOuvertes: true, operateurs: [] },
  ],
};

export const COMPTE = {
  prenom: 'Roland',
  nom: 'Rugenge',
  email: 'roland@exemple.test',
  emailMasque: 'r•••••@exemple.test',
  telephone: '+243812345678',
  pays: { codeIso2: 'cd', nom: 'Congo (RDC)' },
  niveauVerification: 0,
  dateInscription: '2026-12-01T10:00:00.000Z',
};

export const SECURITE = {
  dateModificationMotDePasse: null,
  dateActivationTotp: null,
  codesSecoursRestants: 0,
  codesSecoursTotal: 8,
  exigeCodeNouvelAppareil: true,
  autoriseMultiAppareils: true,
  minutesInactivite: 15,
};

export const IDENTITE: Schemas['Identite'] = { niveau: 0, etat: 'nonVerifiee', demande: null };

export const jetons = (numero = 1): Schemas['Jetons'] => ({
  jetonAcces: `acces-${numero}`,
  jetonRafraichissement: `rafraichissement-${numero}`,
  dateExpirationSession: '2099-01-01T00:00:00.000Z',
});

export const SESSION = {
  etape: 'terminee',
  dateExpirationAcces: '2099-01-01T00:00:00.000Z',
  jetons: jetons(),
  identifiantAppareil: 'appareil-1',
} as Schemas['SessionOuverte'];

export const erreur = (statut: number, code: string, details: object = {}): Reponse => [
  statut,
  { erreur: { code, message: code, details, idRequete: 'req_test' } },
];

/** Remplace le réseau. Une route absente fait échouer la requête avec 404. */
export function simulerApi(routes: Routes = {}): Appel[] {
  const appels: Appel[] = [];
  const toutes: Routes = {
    'GET /v1/config/public': configuration(),
    'GET /v1/pays': [200, PAYS],
    'GET /v1/compte': [200, COMPTE],
    'GET /v1/compte/securite': [200, SECURITE],
    'GET /v1/identite': [200, IDENTITE],
    'GET /v1/compte/sessions': [200, { donnees: [] }],
    'POST /v1/auth/deconnexion': [204],
    ...ACTIFS,
    ...ECHANGES,
    ...routes,
  };
  globalThis.fetch = jest.fn(async (url, options) => {
    const adresse = new URL(url as string);
    const route = `${options?.method} ${adresse.pathname}`;
    const appel: Appel = {
      route,
      adresse,
      corps: typeof options?.body === 'string' ? (JSON.parse(options.body) as Record<string, unknown>) : undefined,
      image: options?.body instanceof Uint8Array ? options.body : undefined,
      enTetes: options?.headers as Record<string, string>,
    };
    appels.push(appel);
    const prevue = toutes[route] ?? erreur(404, 'INTROUVABLE');
    const [statut, corps] = typeof prevue === 'function' ? await prevue(appel) : prevue;
    return new Response(corps === undefined ? null : JSON.stringify(corps), {
      status: statut,
      headers: { 'Content-Type': 'application/json' },
    });
  });
  return appels;
}

/** Session récente gardée par l'appareil, que l'application reprend à son lancement. */
export async function connecter(): Promise<void> {
  await ouvrirSession(SESSION);
  await coffre.ecrire('activite', JSON.stringify({ date: Date.now(), minutes: 15 }));
}
