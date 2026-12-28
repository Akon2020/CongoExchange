'use client';

import { ClockCounterClockwiseIcon } from '@phosphor-icons/react/ssr';
import { useTranslations } from 'next-intl';
import { ErreurChargement } from '@/components/commun/ErreurChargement';
import { Carte, EnTeteCarte } from '@/components/ui/Carte';
import { EtatVide, SqueletteLignes } from '@/components/ui/Etats';
import { useOperationsRecentes } from '@/hooks/useActifs';
import { LigneOperation } from './LigneOperation';

export const NOMBRE_RECENTES = 4;

export function ActiviteRecente() {
  const t = useTranslations('client.operations');
  const { data, error, refetch } = useOperationsRecentes(NOMBRE_RECENTES);
  return (
    <Carte>
      <EnTeteCarte titre={t('recente')} lien={data && data.total > 0 ? '/activite' : undefined} />
      {!data && !error && <SqueletteLignes />}
      {!data && error && <ErreurChargement erreur={error} surNouvelEssai={refetch} />}
      {data?.total === 0 && (
        <EtatVide icone={ClockCounterClockwiseIcon} titre={t('vide.titre')} texte={t('vide.texte')} />
      )}
      {data && data.total > 0 && (
        <ul>
          {data.donnees.map((operation) => (
            <LigneOperation key={operation.reference} operation={operation} />
          ))}
        </ul>
      )}
    </Carte>
  );
}
