'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { SuiviEtapes, type EtapeSuivi } from '@/components/ui/Etats';
import type { DetailOperation } from '@/lib/api/services';
import { listerEtapes, type EtapeOperation } from './etapes';

type CleEtape = 'vente.initie';

/** Titre de chaque étape, propre au type d'opération, ou à défaut le nom du statut. */
function useTitreEtape({ type, symbole, cible }: DetailOperation) {
  const t = useTranslations('client.operations.suivi');
  const statuts = useTranslations('statuts');
  return ({ statut }: EtapeOperation) => {
    if (statut === 'termine' || statut === 'confirme') {
      return t(`fin.${type}`, { symbole: cible?.symbole ?? symbole });
    }
    const cle = `${type}.${statut}` as CleEtape;
    if (t.has(`etapes.${cle}`)) return t(`etapes.${cle}`, { symbole });
    return statut === 'initie' ? t('creee') : statuts(statut);
  };
}

/** Frise des étapes d'une opération. */
export function Suivi({ operation }: { operation: DetailOperation }) {
  const t = useTranslations('client.operations.suivi');
  const format = useFormatter();
  const titrer = useTitreEtape(operation);
  const etapes = listerEtapes(operation).map((etape): EtapeSuivi => {
    const date =
      etape.date &&
      format.dateTime(new Date(etape.date), { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
    return {
      titre: titrer(etape),
      detail: date && etape.etat === 'enCours' ? t('depuis', { date }) : date,
      etat: etape.etat,
    };
  });
  return (
    <>
      <h2 className="mb-3 text-h3">{t('titre')}</h2>
      <SuiviEtapes etapes={etapes} />
    </>
  );
}
