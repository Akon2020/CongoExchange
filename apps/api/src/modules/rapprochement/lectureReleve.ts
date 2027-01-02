import { additionner, estSuperieur, normaliserDecimal } from '../../lib/argent';
import { lireCsv } from '../../lib/csv';
import { ErreurMetier } from '../../lib/erreurs';

/** Colonnes attendues dans la première ligne du fichier, dans n'importe quel ordre. */
export const COLONNES_RELEVE = ['idTransaction', 'date', 'montant', 'numeroPayeur'] as const;
type Colonne = (typeof COLONNES_RELEVE)[number];
const FACULTATIVE: Colonne = 'numeroPayeur';

const LIGNES_MAXIMUM = 20_000;
const JOUR_MS = 24 * 3_600_000;
const MONTANT = /^\d{1,16}([.,]\d{1,2})?$/;
const DATE = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})(:\d{2})?$/;

export interface LigneLue {
  idTransactionOperateur: string;
  montant: string;
  numeroPayeur: string | null;
  dateTransaction: Date;
}

const refuser = (message: string, ligne?: number) =>
  new ErreurMetier(422, 'RELEVE_ILLISIBLE', message, { details: ligne === undefined ? {} : { ligne } });

/**
 * Lit les entrées d'argent d'une journée. Les heures du fichier sont celles du compte marchand : `debut` est le
 * premier instant de cette journée. Une seule ligne fausse refuse tout le fichier, avec son numéro.
 */
export function lireReleve(contenu: string, dateJournee: string, debut: Date) {
  const [entete, ...corps] = lireCsv(contenu);
  const noms = (entete ?? []).map((nom) => nom.toLowerCase());
  const positions = new Map(COLONNES_RELEVE.map((colonne) => [colonne, noms.indexOf(colonne.toLowerCase())]));
  const absentes = COLONNES_RELEVE.filter((colonne) => colonne !== FACULTATIVE && positions.get(colonne) === -1);
  if (absentes.length > 0) throw refuser(`Colonnes absentes du fichier : ${absentes.join(', ')}.`);
  if (corps.length > LIGNES_MAXIMUM) throw refuser(`Le fichier dépasse ${LIGNES_MAXIMUM} lignes.`);

  const decalageMs = debut.getTime() - Date.parse(`${dateJournee}T00:00:00Z`);
  const vus = new Set<string>();
  const lignes = corps.map((champs, rang): LigneLue => {
    const numero = rang + 2;
    const lire = (colonne: Colonne) => champs[positions.get(colonne) ?? -1] ?? '';
    const idTransactionOperateur = lire('idTransaction');
    if (!/^[\w.-]{3,60}$/.test(idTransactionOperateur)) throw refuser('Identifiant de transaction incorrect.', numero);
    const cle = idTransactionOperateur.toLowerCase();
    if (vus.has(cle)) throw refuser('Cette transaction figure deux fois dans le fichier.', numero);
    vus.add(cle);
    const montant = lire('montant').replace(/[\s\u00A0\u202F]/g, '');
    if (!MONTANT.test(montant) || !estSuperieur(montant.replace(',', '.'), '0')) {
      throw refuser("Montant incorrect : seules les entrées d'argent sont attendues.", numero);
    }
    const [, jour, heure, secondes = ':00'] = DATE.exec(lire('date')) ?? [];
    const instant = new Date(Date.parse(`${jour}T${heure}${secondes}Z`) + decalageMs);
    if (Number.isNaN(instant.getTime())) throw refuser('Date attendue au format 2026-06-03 09:15.', numero);
    if (instant < debut || instant.getTime() >= debut.getTime() + JOUR_MS) {
      throw refuser("Cette transaction n'est pas de la journée choisie.", numero);
    }
    const numeroPayeur = lire('numeroPayeur').replace(/[^\d+]/g, '');
    if (numeroPayeur.length > 20) throw refuser('Numéro du payeur incorrect.', numero);
    return {
      idTransactionOperateur,
      montant: normaliserDecimal(montant.replace(',', '.')),
      numeroPayeur: numeroPayeur || null,
      dateTransaction: instant,
    };
  });
  return { lignes, total: additionner(...lignes.map(({ montant }) => montant)) };
}
