import { Redirect, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { EcranEmpile } from '@/components/metier/Ecran';
import { EnConstruction } from '@/components/metier/EnConstruction';
import { OPERATIONS } from '@/components/metier/operations';

export default function EcranOperation() {
  const { t } = useTranslation();
  const { operation } = useLocalSearchParams<'/echanger/[operation]'>();
  const cle = OPERATIONS.find((o) => o.cle === operation)?.cle;
  // Un lien vers une opération qui n'existe pas ramène à l'accueil.
  if (!cle) return <Redirect href="/" />;
  return (
    <EcranEmpile titre={t(`echanger.${cle}.titre`)}>
      <EnConstruction />
    </EcranEmpile>
  );
}
