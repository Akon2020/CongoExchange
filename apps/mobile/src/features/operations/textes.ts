import { useTranslation } from 'react-i18next';
import {
  ArrowLineDownIcon,
  ArrowLineUpIcon,
  ArrowsLeftRightIcon,
  GiftIcon,
  HandCoinsIcon,
  PaperPlaneTiltIcon,
  ShoppingCartIcon,
  type Icone,
} from '@/components/ui/icones';
import { useParametreTexte } from '@/features/configuration/useParametres';
import { usePreferences } from '@/services/preferences';
import type { ThemeColors } from '@/theme';
import { estMemeJour, formaterDateCourte, formaterHeure } from '@/utils/format';
import { formaterMontant, formaterQuantite } from '@/utils/montants';
import type { DetailOperation, Operation } from './requetes';

export const ICONES_OPERATION: Record<Operation['type'], Icone> = {
  achat: ShoppingCartIcon,
  vente: HandCoinsIcon,
  conversion: ArrowsLeftRightIcon,
  envoi: PaperPlaneTiltIcon,
  depot: ArrowLineDownIcon,
  retrait: ArrowLineUpIcon,
  retraitParrainage: GiftIcon,
};

export const estReussie = ({ statut }: Pick<Operation, 'statut'>) => statut === 'termine' || statut === 'confirme';

/** Une opération sans suite n'a rien changé aux soldes : son montant n'a pas de signe. */
export const estSansSuite = ({ statut }: Pick<Operation, 'statut'>) => statut === 'annule' || statut === 'echoue';

/** Titre, moyen et montant d'une opération, écrits de la même façon partout. */
export function useDecrireOperation() {
  const { t } = useTranslation();
  const langue = usePreferences((etat) => etat.langue);
  const crypto = (montant: string, symbole: string) => `${formaterQuantite(montant, langue)}\u00a0${symbole}`;

  /** Montant tel que le client le voit : ce qu'il reçoit, ou à défaut ce qui sort de son portefeuille. */
  function ecrireMontant(operation: Operation): string {
    const { type, symbole, cible, codeDevise, montantCrypto, montantFiat, montantTotal, estRecu } = operation;
    if (estSansSuite(operation)) {
      return type === 'achat' && codeDevise
        ? formaterMontant(montantTotal, codeDevise, langue)
        : crypto(montantCrypto, symbole);
    }
    if (cible) return `+${crypto(cible.montant, cible.symbole)}`;
    if (type === 'vente' && montantFiat && codeDevise) return `+${formaterMontant(montantFiat, codeDevise, langue)}`;
    return `${type === 'achat' || type === 'depot' || estRecu ? '+' : '-'}${crypto(montantCrypto, symbole)}`;
  }

  return (operation: Operation) => {
    const { type, symbole, reseau, tiers, cible } = operation;
    const montant = ecrireMontant(operation);
    const couleur: keyof ThemeColors = estSansSuite(operation)
      ? 'text2'
      : estReussie(operation) && montant.startsWith('+')
        ? 'success'
        : 'text';
    return {
      titre: cible
        ? t('operations.titreConversion', { symbole, cible: cible.symbole })
        : t(`operations.titres.${operation.estRecu ? 'recu' : type}`, { symbole }),
      moyen: tiers ?? (reseau ? t('operations.reseau', { code: reseau.code }) : t('operations.portefeuille')),
      montant,
      couleur,
      barre: operation.statut === 'annule',
    };
  };
}

/** « aujourd'hui 09:12 », puis « 30 mai ». */
export function useDateOperation() {
  const { t } = useTranslation();
  const langue = usePreferences((etat) => etat.langue);
  return (iso: string) => {
    const date = new Date(iso);
    return estMemeJour(date, new Date())
      ? t('operations.aujourdhuiHeure', { heure: formaterHeure(date, langue) })
      : formaterDateCourte(date, langue);
  };
}

/** Ce qui se passe maintenant pour une opération en cours. */
export function useTexteEnCours(operation: DetailOperation): string {
  const { t } = useTranslation();
  const langue = usePreferences((etat) => etat.langue);
  const delai = useParametreTexte('retraits.delaiAnnonce');
  const { type, symbole, tiers, viaPortefeuille, codeDevise } = operation;
  const cas =
    type === 'vente' && viaPortefeuille ? 'ventePortefeuille' : type === 'retrait' && delai ? 'retraitDelai' : type;
  const ecrire = (montant: string, unite: string) => `${formaterQuantite(montant, langue)}\u00a0${unite}`;
  return t(`operations.enCours.${cas}.texte`, {
    symbole,
    tiers: tiers ?? '',
    delai: delai ?? '',
    paye: ecrire(operation.montantTotal, codeDevise ?? symbole),
    recu: ecrire(operation.montantRecu, operation.uniteRecue),
  });
}
