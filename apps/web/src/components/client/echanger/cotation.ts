import { useLocale, useNow, useTranslations } from 'next-intl';
import { DUREE_COTATION_MS, type EtatCotation } from '@/hooks/useEchange';
import { useMessageErreur } from '@/hooks/useErreurs';
import { ErreurApi } from '@/lib/api/erreurs';
import type { Cotation } from '@/lib/api/services';
import { formaterAvecUnite, formaterDecimal, formaterPrix } from '@/lib/format';
import type { MontantSaisi } from './ChampMontant';

const SUR_LE_MONTANT = new Set(['MONTANT_TROP_FAIBLE', 'MONTANT_TROP_ELEVE', 'PLAFOND_DEPASSE', 'SOLDE_INSUFFISANT']);

/** Champ refusé par l'API, dans une erreur de validation. */
export function champRefuse(erreur: unknown, champ: string): boolean {
  if (!(erreur instanceof ErreurApi) || erreur.code !== 'VALIDATION_ECHOUEE') return false;
  const { champs } = erreur.details;
  return typeof champs === 'object' && champs !== null && champ in champs;
}

export const concerneMontant = (erreur: unknown) =>
  (erreur instanceof ErreurApi && SUR_LE_MONTANT.has(erreur.code)) || champRefuse(erreur, 'montant');

/** Erreur à écrire sous le montant : ce que la saisie montre d'abord, puis ce que l'API a refusé. */
export function useErreurMontant() {
  const t = useTranslations('client.echange');
  const messageErreur = useMessageErreur();
  return ({ estIllisible }: MontantSaisi, depasseSolde: boolean, ...erreurs: unknown[]): string | undefined => {
    if (estIllisible) return t('montantIllisible');
    if (depasseSolde) return t('soldeInsuffisant');
    const erreur = erreurs.find(concerneMontant);
    if (!erreur) return undefined;
    return champRefuse(erreur, 'montant') ? t('tropDeDecimales') : messageErreur(erreur);
  };
}

/** Montants et frais d'une cotation, écrits de la même façon dans tous les parcours. */
export function useTextesCotation() {
  const langue = useLocale();
  return (cotation: Cotation | undefined) => {
    const montant = (valeur: string | undefined, unite: string | undefined) =>
      valeur && unite ? formaterAvecUnite(valeur, unite, langue) : undefined;
    return {
      pourcentage: cotation && `${formaterDecimal(cotation.pourcentageFrais, langue)}\u00a0%`,
      frais: montant(cotation?.montantFrais, cotation?.uniteFrais),
      total: montant(cotation?.montantTotal, cotation?.uniteTotal),
      recu: montant(cotation?.montantRecu, cotation?.uniteRecue),
      cours: cotation && `1 ${cotation.symbole} = ${formaterPrix(cotation.coursApplique, 'USD', langue)}`,
    };
  };
}

export const attendu = ({ montantTotal, montantRecu }: Cotation) => ({ montantTotal, montantRecu });

/** Secondes avant le prochain relevé du cours. Zéro : il ne se fera plus tout seul. */
export function useSecondesAvantReleve({ releveeA, cotation }: EtatCotation): number | null {
  const maintenant = useNow({ updateInterval: 1000 });
  if (!cotation || !releveeA) return null;
  return Math.max(0, Math.ceil((releveeA + DUREE_COTATION_MS - maintenant.getTime()) / 1000));
}
