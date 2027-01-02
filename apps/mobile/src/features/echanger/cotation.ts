import { useTranslation } from 'react-i18next';
import { useMessageErreur } from '@/hooks/useErreurs';
import { ErreurApi } from '@/services/api/erreurs';
import { usePreferences, type Langue } from '@/services/preferences';
import { formaterAnciennete } from '@/utils/format';
import { analyserDecimal, formaterDecimal, formaterPrix, formaterQuantite } from '@/utils/montants';
import type { Cotation } from './requetes';

/** Les ordres sont tenus en dollars. */
export const DEVISE_ORDRES = 'USD';

export interface MontantSaisi {
  /** Au format de l'API, absent si la saisie est vide, nulle ou illisible. */
  valeur: string | null;
  estIllisible: boolean;
}

export function lireMontant(saisie: string, langue: Langue): MontantSaisi {
  const valeur = analyserDecimal(saisie, langue);
  return { valeur: valeur === '0' ? null : valeur, estIllisible: saisie.trim() !== '' && valeur === null };
}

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
  const { t } = useTranslation();
  const messageErreur = useMessageErreur();
  return ({ estIllisible }: MontantSaisi, depasseSolde: boolean, ...erreurs: unknown[]): string | undefined => {
    if (estIllisible) return t('echange.montantIllisible');
    if (depasseSolde) return t('erreursApi.SOLDE_INSUFFISANT');
    const erreur = erreurs.find(concerneMontant);
    if (!erreur) return undefined;
    return champRefuse(erreur, 'montant') ? t('echange.tropDeDecimales') : messageErreur(erreur);
  };
}

export const ecrireMontant = (valeur: string, unite: string, langue: Langue) =>
  `${formaterQuantite(valeur, langue)}\u00a0${unite}`;

export const ecrirePourcentage = (valeur: string, langue: Langue) => `${formaterDecimal(valeur, langue)}\u00a0%`;

/** Montants et frais d'une cotation, écrits de la même façon dans tous les parcours. */
export function useTextesCotation() {
  const { t } = useTranslation();
  const langue = usePreferences((etat) => etat.langue);
  return (cotation: Cotation | undefined) => {
    const montant = (valeur: string | undefined, unite: string | undefined) =>
      valeur && unite ? ecrireMontant(valeur, unite, langue) : undefined;
    return {
      pourcentage: cotation ? ecrirePourcentage(cotation.pourcentageFrais, langue) : '…',
      frais: montant(cotation?.montantFrais, cotation?.uniteFrais),
      total: montant(cotation?.montantTotal, cotation?.uniteTotal),
      recu: montant(cotation?.montantRecu, cotation?.uniteRecue),
      cours: cotation && `1 ${cotation.symbole} = ${formaterPrix(cotation.coursApplique, langue)}\u00a0USD`,
      taux:
        cotation?.tauxConversion && cotation.symboleCible
          ? `1 ${cotation.symbole} = ${ecrireMontant(cotation.tauxConversion, cotation.symboleCible, langue)}`
          : undefined,
      releve:
        cotation && t('echange.coursReleve', { anciennete: formaterAnciennete(new Date(cotation.dateCours), t).toLowerCase() }),
    };
  };
}

export const attendu = ({ montantTotal, montantRecu }: Cotation) => ({ montantTotal, montantRecu });
