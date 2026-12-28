import type { DetailOperation } from '@/lib/api/services';

type Statut = DetailOperation['statut'];
type Suivi = Pick<DetailOperation, 'type' | 'statut' | 'etapes'>;

export interface EtapeOperation {
  statut: Statut;
  etat: 'faite' | 'enCours' | 'aVenir' | 'echec';
  /** Absente pour une étape à venir. */
  date?: string;
}

/** Suite normale de chaque opération. L'API décide seule des passages. */
const PARCOURS: Partial<Record<DetailOperation['type'], Statut[]>> = {
  achat: ['initie', 'enAttentePaiement', 'paiementDeclare', 'enVerification', 'termine'],
  vente: ['initie', 'enAttentePaiement', 'paiementDeclare', 'enVerification', 'termine'],
  retrait: ['initie', 'enVerification', 'enTraitement', 'termine'],
};

export const estFinie = (statut: Statut) => ['termine', 'confirme', 'echoue', 'annule'].includes(statut);

/** Étapes passées, étape en cours, puis étapes à venir. */
export function listerEtapes({ type, statut, etapes }: Suivi): EtapeOperation[] {
  // Un message de l'équipe garde le statut : ce n'est pas une étape de plus.
  const passees = etapes.filter((etape, i) => etape.statut !== etapes[i - 1]?.statut);
  const finie = estFinie(statut);
  const vues = passees
    // Une fois le paiement déclaré, l'attente du paiement n'apprend plus rien.
    .filter((etape) => etape.statut !== 'enAttentePaiement' || etape === passees.at(-1))
    .map((etape, i, liste): EtapeOperation => ({
      statut: etape.statut,
      date: etape.date,
      etat:
        i < liste.length - 1
          ? 'faite'
          : !finie
            ? 'enCours'
            : statut === 'echoue' || statut === 'annule'
              ? 'echec'
              : 'faite',
    }));
  if (finie) return vues;
  const parcours = PARCOURS[type] ?? ['initie', 'termine'];
  // Une vente prise sur le portefeuille passe de la création à la vérification.
  const suite = parcours.slice(parcours.indexOf(statut) + 1);
  const aVenir = suite.length > 0 ? suite : (['termine'] as const);
  return [...vues, ...aVenir.map((prochain): EtapeOperation => ({ statut: prochain, etat: 'aVenir' }))];
}

/** Dernier message de l'équipe resté sans suite. */
export function lirePrecision({ statut, etapes }: Suivi): string | null {
  const derniere = etapes.at(-1);
  if (estFinie(statut) || derniere?.auteur !== 'membre') return null;
  return derniere.commentaire;
}
