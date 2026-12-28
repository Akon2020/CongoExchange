import type { Marche } from '@/features/actifs/requetes';
import type { Operation, useActivite } from './requetes';

export const TYPES = ['achat', 'vente', 'depot', 'retrait', 'conversion', 'envoi', 'retraitParrainage'] as const;

export const STATUTS = {
  tous: undefined,
  enCours: 'initie,enAttentePaiement,paiementDeclare,enVerification,enTraitement',
  terminees: 'termine,confirme',
  sansSuite: 'annule,echoue',
} as const;

export const JOURS = { toutes: undefined, semaine: 7, mois: 30, trimestre: 90 } as const;

export interface FiltresActivite {
  /** Vide : tous les types. */
  types: Operation['type'][];
  statut: keyof typeof STATUTS;
  periode: keyof typeof JOURS;
}

export const SANS_FILTRE: FiltresActivite = { types: [], statut: 'tous', periode: 'toutes' };

/** Premier instant d'une période de `jours` jours qui se termine aujourd'hui. */
export function debutPeriode(jours: number | undefined, maintenant = new Date()): string | undefined {
  if (!jours) return undefined;
  const debut = new Date(maintenant);
  debut.setHours(0, 0, 0, 0);
  debut.setDate(debut.getDate() - jours + 1);
  return debut.toISOString();
}

type FiltresApi = Parameters<typeof useActivite>[0];

export const versApi = ({ types, statut, periode }: FiltresActivite): FiltresApi => ({
  type: types.length > 0 ? types.join(',') : undefined,
  statut: STATUTS[statut],
  dateDebut: debutPeriode(JOURS[periode]),
});

/** Le nom d'une crypto se cherche par son symbole, une opération par le début de sa référence. */
export function preciserRecherche(recherche: string, marches: Marche[] = []): string | undefined {
  const texte = recherche.trim();
  const debut = texte.toLowerCase();
  const crypto = debut.length > 2 ? marches.find(({ nom }) => nom.toLowerCase().startsWith(debut)) : undefined;
  return crypto?.symbole ?? (texte.replace(/[^A-Za-z0-9-]/g, '').slice(0, 20) || undefined);
}

/** Réunit les opérations du jour, puis celles de chaque mois, dans l'ordre reçu. */
export function grouperParDate(operations: Operation[], maintenant = new Date()) {
  const groupes: { cle: string; date: Date; estAujourdhui: boolean; operations: Operation[] }[] = [];
  for (const operation of operations) {
    const date = new Date(operation.dateCreation);
    const estAujourdhui = date.toDateString() === maintenant.toDateString();
    const cle = estAujourdhui ? 'aujourdhui' : `${date.getFullYear()}-${date.getMonth()}`;
    const dernier = groupes.at(-1);
    if (dernier?.cle === cle) dernier.operations.push(operation);
    else groupes.push({ cle, date, estAujourdhui, operations: [operation] });
  }
  return groupes;
}
