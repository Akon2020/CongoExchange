import {
  additionner,
  diviser,
  maximum,
  multiplier,
  normaliserDecimal,
  partEnPourcentage,
  soustraire,
  tronquer,
} from '../../lib/argent';

/** Les comptes sont tenus en USD, la devise des ordres. */
export const DEVISE_ORDRES = 'USD';
const DECIMALES_DEVISE = 2;
const DECIMALES_TAUX = 18;

interface Achat {
  montantFiat: string;
  cours: string;
  pourcentage: string;
  decimales: number;
}

/** Les frais s'ajoutent au montant : 50 USD à 5 % se paient 52,50 USD. */
export function calculerAchat({ montantFiat, cours, pourcentage, decimales }: Achat) {
  const montantFrais = partEnPourcentage(montantFiat, pourcentage, DECIMALES_DEVISE);
  return {
    montantFiat: normaliserDecimal(montantFiat),
    montantCrypto: tronquer(diviser(montantFiat, cours), decimales),
    montantFrais,
    montantTotal: additionner(montantFiat, montantFrais),
  };
}

interface Vente {
  montantCrypto: string;
  cours: string;
  pourcentage: string;
}

/** Les frais sont déduits du paiement : 10 USDT à 3 % rapportent 9,70 USD. */
export function calculerVente({ montantCrypto, cours, pourcentage }: Vente) {
  const montantBrut = tronquer(multiplier(montantCrypto, cours), DECIMALES_DEVISE);
  const montantFrais = partEnPourcentage(montantBrut, pourcentage, DECIMALES_DEVISE);
  return { montantFrais, montantFiat: soustraire(montantBrut, montantFrais), montantTotal: montantCrypto };
}

interface Conversion {
  montantCrypto: string;
  cours: string;
  coursCible: string;
  pourcentage: string;
  decimales: number;
  decimalesCible: number;
}

/** Les frais sont déduits du montant converti, dans la crypto d'origine. */
export function calculerConversion(c: Conversion) {
  const montantFrais = partEnPourcentage(c.montantCrypto, c.pourcentage, c.decimales);
  const net = soustraire(c.montantCrypto, montantFrais);
  return {
    montantFrais,
    montantCible: tronquer(diviser(multiplier(net, c.cours), c.coursCible), c.decimalesCible),
    tauxConversion: tronquer(diviser(c.cours, c.coursCible), DECIMALES_TAUX),
    montantTotal: c.montantCrypto,
  };
}

interface Envoi {
  montantCrypto: string;
  pourcentage: string;
  decimales: number;
}

/** Les frais s'ajoutent au montant : le destinataire reçoit exactement ce qui est annoncé. */
export function calculerEnvoi({ montantCrypto, pourcentage, decimales }: Envoi) {
  const montantFrais = partEnPourcentage(montantCrypto, pourcentage, decimales);
  return { montantFrais, montantTotal: additionner(montantCrypto, montantFrais) };
}

interface Retrait extends Envoi {
  /** Minimum général et frais du réseau, dans la crypto retirée. */
  minimum: string;
  fraisReseau: string;
}

/** Le pourcentage, sans descendre sous le minimum ni sous les frais du réseau. Les frais sont déduits du montant. */
export function calculerRetrait({ montantCrypto, pourcentage, decimales, minimum, fraisReseau }: Retrait) {
  const montantFrais = maximum(partEnPourcentage(montantCrypto, pourcentage, decimales), minimum, fraisReseau);
  return { montantFrais, montantRecu: soustraire(montantCrypto, montantFrais), montantTotal: montantCrypto };
}
