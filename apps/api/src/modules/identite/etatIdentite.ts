import type { StatutVerification } from '../../db/models';
import type { EtatIdentite } from './identite.schema';

/** Une identité vérifiée le reste, même si une demande de niveau supérieur est en cours ou refusée. */
export function etatIdentite(niveau: number, statut: StatutVerification | null | undefined): EtatIdentite {
  if (niveau > 0) return 'verifiee';
  switch (statut) {
    case 'enAttente':
    case 'enCours':
      return 'enAttente';
    case 'refusee':
      return 'refusee';
    case 'nouveauDocumentDemande':
      return 'documentDemande';
    default:
      return 'nonVerifiee';
  }
}
