import { useTranslation } from 'react-i18next';
import type { EtapeSuivi } from '@/components/ui/Etats';
import { usePreferences } from '@/services/preferences';
import { formaterDateHeure } from '@/utils/format';
import { listerEtapes, type EtapeOperation } from './etapes';
import type { DetailOperation } from './requetes';

type CleEtape = 'vente.initie';

/** Étapes d'une opération : passées, en cours et à venir. */
export function useEtapes(operation: DetailOperation): EtapeSuivi[] {
  const { t, i18n } = useTranslation();
  const langue = usePreferences((etat) => etat.langue);
  const { type, symbole, cible } = operation;

  /** Titre propre au type d'opération, ou à défaut le nom du statut. */
  const titrer = ({ statut }: EtapeOperation) => {
    if (statut === 'termine' || statut === 'confirme') {
      return t(`operations.suivi.fin.${type}`, { symbole: cible?.symbole ?? symbole });
    }
    const cle = `operations.suivi.etapes.${type}.${statut}`;
    if (i18n.exists(cle)) return t(cle as `operations.suivi.etapes.${CleEtape}`, { symbole });
    return statut === 'initie' ? t('operations.suivi.creee') : t(`statuts.${statut}`);
  };
  return listerEtapes(operation).map((etape): EtapeSuivi => {
    const date = etape.date && formaterDateHeure(new Date(etape.date), langue);
    return {
      titre: titrer(etape),
      detail: date && etape.etat === 'enCours' ? t('operations.suivi.depuis', { date }) : date,
      etat: etape.etat,
    };
  });
}
