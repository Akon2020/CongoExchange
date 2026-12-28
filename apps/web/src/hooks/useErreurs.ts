import { useLocale, useTranslations } from 'next-intl';
import { ErreurApi } from '@/lib/api/erreurs';
import { formaterDecimal } from '@/lib/format';

const nombre = (valeur: unknown) => (typeof valeur === 'number' ? valeur : 0);

/** Traduit une erreur de l'API : son message, en français, n'est jamais affiché tel quel. */
export function useMessageErreur() {
  const t = useTranslations('erreursApi');
  const langue = useLocale();
  return (erreur: unknown): string => {
    if (!(erreur instanceof ErreurApi)) return t('INCONNUE');
    const { code, details } = erreur;
    const essais = details.essaisRestants;
    if (typeof essais === 'number' && essais > 0) {
      if (code === 'IDENTIFIANTS_INVALIDES' || code === 'MOT_DE_PASSE_INCORRECT') {
        const minutes = nombre(details.dureeBlocageMinutes);
        return t(`${code}_ESSAIS`, { essais, minutes });
      }
      if (code === 'CODE_INVALIDE') return t('CODE_INVALIDE_ESSAIS', { essais });
    }
    if (code === 'COMPTE_BLOQUE') {
      return t(code, { minutes: Math.max(1, Math.ceil(nombre(details.secondesAvantDeblocage) / 60)) });
    }
    if (code === 'CODE_DEJA_ENVOYE') return t(code, { secondes: nombre(details.secondesAvantRenvoi) });
    // Limites d'une opération, avec leur unité.
    const montant = (valeur: unknown) =>
      typeof valeur === 'string' ? `${formaterDecimal(valeur, langue)}\u00a0${String(details.unite ?? '')}`.trim() : '';
    if (code === 'MONTANT_TROP_FAIBLE') return t(code, { montant: montant(details.minimum) });
    if (code === 'MONTANT_TROP_ELEVE') return t(code, { montant: montant(details.maximum) });
    if (code === 'PLAFOND_DEPASSE') {
      return t(code, { plafond: montant(details.plafond), montant: montant(details.reste) });
    }
    return t.has(code as 'INCONNUE') ? t(code as 'INCONNUE') : t('INCONNUE');
  };
}

type CleValidation = Parameters<ReturnType<typeof useTranslations<'validation'>>>[0];

/** Les schémas zod portent une clé de traduction en guise de message. */
export const cle = (nom: CleValidation) => nom;

export function useMessageChamp() {
  const t = useTranslations('validation');
  return (erreur?: { message?: string }): string | undefined => {
    if (!erreur) return undefined;
    const nom = erreur.message as CleValidation | undefined;
    return nom && t.has(nom) ? t(nom) : t('invalide');
  };
}
