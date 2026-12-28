import { ecrireMontant } from './affichage';

/** Contrôles que l'équipe coche avant de valider un ordre. Le libellé est figé avec l'ordre. */
export const CONTROLES = [
  'paiementRecu',
  'montantExact',
  'numeroIdentique',
  'adresseValide',
  'cryptosRecues',
  'confirmations',
  'nomIdentique',
  'paiementEffectue',
] as const;
export type CodeControle = (typeof CONTROLES)[number];

export interface Controle {
  code: CodeControle;
  libelle: string;
}

interface Achat {
  operateur: string;
  montantTotal: string;
  codeDevise: string;
  /** Absent si les cryptos vont sur le portefeuille Congo Exchange. */
  reseau: string | null;
}

export const controlesAchat = ({ operateur, montantTotal, codeDevise, reseau }: Achat): Controle[] => [
  { code: 'paiementRecu', libelle: `Paiement reçu sur le compte marchand ${operateur}` },
  { code: 'montantExact', libelle: `Montant exact (${ecrireMontant(montantTotal, codeDevise)})` },
  { code: 'numeroIdentique', libelle: 'Numéro payeur identique au numéro déclaré' },
  ...(reseau ? [{ code: 'adresseValide' as const, libelle: `Adresse de réception valide (${reseau})` }] : []),
];

interface Vente {
  montantCrypto: string;
  symbole: string;
  reseau: string;
  /** Absent si les cryptos viennent du portefeuille Congo Exchange. */
  confirmationsRequises: number | null;
}

export const controlesVente = ({ montantCrypto, symbole, reseau, confirmationsRequises }: Vente): Controle[] => [
  ...(confirmationsRequises === null
    ? []
    : [
        { code: 'cryptosRecues' as const, libelle: `${ecrireMontant(montantCrypto, symbole)} reçus sur l'adresse de la vente` },
        { code: 'confirmations' as const, libelle: `${confirmationsRequises} confirmations sur le réseau ${reseau}` },
      ]),
  { code: 'nomIdentique', libelle: 'Nom du compte Mobile Money identique au profil' },
  { code: 'paiementEffectue', libelle: 'Paiement Mobile Money effectué' },
];
