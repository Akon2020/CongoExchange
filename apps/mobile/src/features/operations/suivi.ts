import { useTranslation } from 'react-i18next';
import type { EtapeSuivi } from '@/components/ui/Etats';
import { usePreferences } from '@/services/preferences';
import { formaterDateHeure } from '@/utils/format';
import type { DetailOperation } from './requetes';
import { estReussie, estSansSuite } from './textes';

/** Étapes déjà passées, puis la dernière à venir tant que l'opération est en cours. */
export function useEtapes(operation: DetailOperation): EtapeSuivi[] {
  const { t } = useTranslation();
  const langue = usePreferences((etat) => etat.langue);
  const { etapes, type, symbole, cible } = operation;
  const sansSuite = estSansSuite(operation);
  const estFinie = sansSuite || estReussie(operation);
  const suivi = etapes.map((etape, i): EtapeSuivi => {
    const estDerniere = i === etapes.length - 1;
    const date = formaterDateHeure(new Date(etape.date), langue);
    return {
      titre: etape.statut === 'initie' ? t('operations.suivi.creee') : t(`statuts.${etape.statut}`),
      detail: estDerniere && !estFinie ? t('operations.suivi.depuis', { date }) : date,
      etat: !estDerniere ? 'faite' : !estFinie ? 'enCours' : sansSuite ? 'echec' : 'faite',
    };
  });
  if (!estFinie) {
    suivi.push({
      titre: t(`operations.suivi.fin.${type}`, { symbole: cible?.symbole ?? symbole }),
      etat: 'aVenir',
    });
  }
  return suivi;
}
