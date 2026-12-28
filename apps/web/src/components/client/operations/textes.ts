import {
  ArrowLineDownIcon,
  ArrowLineUpIcon,
  ArrowsLeftRightIcon,
  GiftIcon,
  HandCoinsIcon,
  PaperPlaneTiltIcon,
  ShoppingCartIcon,
} from '@phosphor-icons/react/ssr';
import { useFormatter, useLocale, useNow, useTranslations } from 'next-intl';
import type { Operation } from '@/lib/api/services';
import { formaterMontant, formaterQuantite } from '@/lib/format';

export const ICONES_OPERATION = {
  achat: ShoppingCartIcon,
  vente: HandCoinsIcon,
  conversion: ArrowsLeftRightIcon,
  envoi: PaperPlaneTiltIcon,
  depot: ArrowLineDownIcon,
  retrait: ArrowLineUpIcon,
  retraitParrainage: GiftIcon,
} satisfies Record<Operation['type'], unknown>;

export const lienOperation = (reference: string) => `/activite/${reference.toLowerCase()}`;

/** Conversation avec l'équipe, absente tant que le numéro n'est pas réglé dans le back-office. */
export function lienWhatsapp(parametres: Record<string, unknown> | undefined): string | null {
  const numero = parametres?.['assistance.whatsapp'];
  return typeof numero === 'string' && numero ? `https://wa.me/${numero.replace(/\D/g, '')}` : null;
}

/** Une opération sans suite n'a rien changé aux soldes : son montant n'a pas de signe. */
export const estSansSuite = ({ statut }: Pick<Operation, 'statut'>) => statut === 'annule' || statut === 'echoue';

/** Titre, moyen et montants d'une opération, écrits de la même façon partout. */
export function useDecrireOperation() {
  const t = useTranslations('client.operations');
  const langue = useLocale();
  const crypto = (montant: string, symbole: string) => `${formaterQuantite(montant, langue)}\u00a0${symbole}`;

  return (operation: Operation) => {
    const { type, symbole, reseau, tiers, cible, codeDevise, montantCrypto, montantFiat, motifEchec, estRecu } = operation;
    const fiat = (montant: string) => codeDevise && formaterMontant(montant, codeDevise, langue);
    const frais = t('frais', { montant: crypto(operation.montantFrais, operation.uniteFrais) });
    const base = {
      titre: cible ? t('titreConversion', { symbole, cible: cible.symbole }) : t(`titres.${estRecu ? 'recu' : type}`, { symbole }),
      moyen: tiers ?? reseau?.code ?? t('portefeuille'),
    };
    if (estSansSuite(operation)) {
      const paye = type === 'achat' && fiat(operation.montantTotal);
      return { ...base, montant: paye || crypto(montantCrypto, symbole), contrepartie: motifEchec ?? '' };
    }
    if (cible) {
      return {
        ...base,
        montant: `+${crypto(cible.montant, cible.symbole)}`,
        contrepartie: `-${crypto(montantCrypto, symbole)}`,
      };
    }
    const signe = type === 'achat' || type === 'depot' || estRecu ? '+' : '-';
    const contrepartie =
      (type === 'achat' && fiat(operation.montantTotal)) || (type === 'vente' && montantFiat && fiat(montantFiat));
    return { ...base, montant: signe + crypto(montantCrypto, symbole), contrepartie: contrepartie || (estRecu ? '' : frais) };
  };
}

/** Date courte : l'heure pour aujourd'hui, le jour sinon, avec l'année si elle est passée. */
export function useDateCourte() {
  const t = useTranslations('client.operations');
  const format = useFormatter();
  const maintenant = useNow();
  const jour = (date: Date) => format.dateTime(date, { dateStyle: 'short' });
  const annee = (date: Date) => format.dateTime(date, { year: 'numeric' });
  return (iso: string) => {
    const date = new Date(iso);
    if (jour(date) === jour(maintenant)) {
      return t('aujourdhui', { heure: format.dateTime(date, { timeStyle: 'short' }) });
    }
    const avecAnnee = annee(date) !== annee(maintenant);
    return format.dateTime(date, { day: 'numeric', month: 'short', ...(avecAnnee && { year: 'numeric' }) });
  };
}
