import type { CategorieNotification } from '../../db/models';

/** Événements annoncés aux clients : catégorie réglable, et email en plus de la notification. */
export const EVENEMENTS = {
  paiementEnVerification: { categorie: 'operations', email: false },
  achatTermine: { categorie: 'operations', email: true },
  venteTerminee: { categorie: 'operations', email: true },
  envoiRecu: { categorie: 'operations', email: true },
  envoiTermine: { categorie: 'operations', email: false },
  retraitEnvoye: { categorie: 'operations', email: true },
  operationRejetee: { categorie: 'operations', email: true },
  operationExpiree: { categorie: 'operations', email: false },
  precisionDemandee: { categorie: 'operations', email: true },
  precisionLitige: { categorie: 'operations', email: true },
  litigeRefuse: { categorie: 'operations', email: true },
  litigeClos: { categorie: 'operations', email: true },
  remboursementEffectue: { categorie: 'operations', email: true },
  soldeCredite: { categorie: 'operations', email: true },
  soldeDebite: { categorie: 'operations', email: true },
  reponseAssistance: { categorie: 'operations', email: true },
  demandeResolue: { categorie: 'operations', email: false },
  nouvelleConnexion: { categorie: 'securite', email: true },
  motDePasseModifie: { categorie: 'securite', email: true },
  identiteValidee: { categorie: 'securite', email: true },
  identiteRefusee: { categorie: 'securite', email: true },
  identiteDocumentDemande: { categorie: 'securite', email: true },
} as const satisfies Record<string, { categorie: CategorieNotification; email: boolean }>;

export type CodeEvenement = keyof typeof EVENEMENTS;
