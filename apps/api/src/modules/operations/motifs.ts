export const MOTIFS_REJET = [
  'paiementNonRecu',
  'montantDifferent',
  'numeroDifferent',
  'preuveIllisible',
  'cryptosNonRecues',
  'nomDifferent',
  'adresseRefusee',
  'autre',
] as const;
export type MotifRejet = (typeof MOTIFS_REJET)[number];

const TEXTES: Record<Exclude<MotifRejet, 'autre'>, { fr: string; en: string }> = {
  paiementNonRecu: { fr: 'Paiement non reçu', en: 'Payment not received' },
  montantDifferent: { fr: 'Montant différent du montant attendu', en: 'Amount different from the expected amount' },
  numeroDifferent: { fr: 'Numéro payeur différent', en: 'Different payer number' },
  preuveIllisible: { fr: 'Preuve illisible ou falsifiée', en: 'Unreadable or altered proof' },
  cryptosNonRecues: { fr: 'Cryptos non reçues', en: 'Cryptos not received' },
  nomDifferent: { fr: 'Nom du compte différent du profil', en: 'Account name different from the profile' },
  adresseRefusee: { fr: 'Adresse refusée', en: 'Address refused' },
};

/** Texte montré au client : le motif, puis le message de l'équipe. */
export function ecrireMotif({ motif, message }: { motif: MotifRejet; message?: string }, langue: 'fr' | 'en'): string {
  const libelle = motif === 'autre' ? undefined : TEXTES[motif][langue];
  return [libelle, message].filter((texte) => texte !== undefined).join('. ');
}
