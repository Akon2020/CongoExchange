import { useTranslation } from 'react-i18next';
import { ErreurApi } from '@/services/api/erreurs';
import type fr from '@/i18n/fr.json';
import { usePreferences } from '@/services/preferences';
import { formaterDecimal } from '@/utils/montants';

const nombre = (valeur: unknown) => (typeof valeur === 'number' ? valeur : 0);

const CODES_AVEC_ESSAIS = ['IDENTIFIANTS_INVALIDES', 'MOT_DE_PASSE_INCORRECT', 'CODE_INVALIDE'] as const;

export const minutesDeblocage = (erreur: ErreurApi) =>
  Math.max(1, Math.ceil(nombre(erreur.details.secondesAvantDeblocage) / 60));

/** Traduit une erreur de l'API : son message, en français, n'est jamais affiché tel quel. */
export function useMessageErreur() {
  const { t, i18n } = useTranslation();
  const langue = usePreferences((etat) => etat.langue);
  return (erreur: unknown): string => {
    if (!(erreur instanceof ErreurApi)) return t('erreursApi.INCONNUE');
    const { code, details } = erreur;
    const essais = nombre(details.essaisRestants);
    const avecEssais = CODES_AVEC_ESSAIS.find((c) => c === code);
    if (avecEssais && essais > 0) {
      return t(`essais.${avecEssais}`, { count: essais, minutes: nombre(details.dureeBlocageMinutes) });
    }
    if (code === 'COMPTE_BLOQUE') return t('erreursApi.COMPTE_BLOQUE', { minutes: minutesDeblocage(erreur) });
    if (code === 'CODE_DEJA_ENVOYE') {
      return t('erreursApi.CODE_DEJA_ENVOYE', { secondes: nombre(details.secondesAvantRenvoi) });
    }
    // Limites d'une opération, avec leur unité.
    const montant = (valeur: unknown) => {
      const unite = typeof details.unite === 'string' ? `\u00a0${details.unite}` : '';
      return typeof valeur === 'string' ? formaterDecimal(valeur, langue) + unite : '';
    };
    if (code === 'MONTANT_TROP_FAIBLE') return t(`erreursApi.${code}`, { montant: montant(details.minimum) });
    if (code === 'MONTANT_TROP_ELEVE') return t(`erreursApi.${code}`, { montant: montant(details.maximum) });
    if (code === 'PLAFOND_DEPASSE') {
      return t(`erreursApi.${code}`, { plafond: montant(details.plafond), montant: montant(details.reste) });
    }
    return i18n.exists(`erreursApi.${code}`)
      ? t(`erreursApi.${code}` as 'erreursApi.INCONNUE')
      : t('erreursApi.INCONNUE');
  };
}

type CleValidation = keyof (typeof fr)['validation'];

/** Les schémas zod portent une clé de traduction en guise de message. */
export const cle = (nom: CleValidation) => nom;

export function useMessageChamp() {
  const { t, i18n } = useTranslation();
  return (message?: string): string | undefined => {
    if (message === undefined) return undefined;
    return i18n.exists(`validation.${message}`)
      ? t(`validation.${message as CleValidation}`)
      : t('validation.invalide');
  };
}
