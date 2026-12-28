import { useTranslation } from 'react-i18next';
import { EcranEmpile } from '@/components/metier/Ecran';
import { EnConstruction } from '@/components/metier/EnConstruction';

export default function EcranParrainage() {
  const { t } = useTranslation();
  return (
    <EcranEmpile titre={t('portefeuille.gains.titre')}>
      <EnConstruction />
    </EcranEmpile>
  );
}
