import { Redirect, useLocalSearchParams } from 'expo-router';
import type { ComponentType } from 'react';
import { useTranslation } from 'react-i18next';
import { EcranEmpile } from '@/components/metier/Ecran';
import { EnConstruction } from '@/components/metier/EnConstruction';
import { OPERATIONS, type CleOperation } from '@/components/metier/operations';
import { Acheter } from '@/features/echanger/Acheter';
import { Convertir } from '@/features/echanger/Convertir';
import { Envoyer } from '@/features/echanger/Envoyer';
import { Retirer } from '@/features/echanger/Retirer';
import { Vendre } from '@/features/echanger/Vendre';

const PARCOURS: Record<CleOperation, ComponentType> = {
  acheter: Acheter,
  vendre: Vendre,
  convertir: Convertir,
  envoyer: Envoyer,
  deposer: Deposer,
  retirer: Retirer,
};

/** Les adresses de dépôt attendent le choix de leur fournisseur (annexe A, décision D6). */
function Deposer() {
  const { t } = useTranslation();
  return (
    <EcranEmpile titre={t('echanger.deposer.titre')}>
      <EnConstruction />
    </EcranEmpile>
  );
}

export default function EcranOperation() {
  const { operation } = useLocalSearchParams<'/echanger/[operation]'>();
  const cle = OPERATIONS.find((o) => o.cle === operation)?.cle;
  // Un lien vers une opération qui n'existe pas ramène à l'accueil.
  if (!cle) return <Redirect href="/" />;
  const Parcours = PARCOURS[cle];
  return <Parcours />;
}
