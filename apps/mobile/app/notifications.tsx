import { useTranslation } from 'react-i18next';
import { EcranEmpile } from '@/components/metier/Ecran';
import { EnConstruction } from '@/components/metier/EnConstruction';

export default function EcranNotifications() {
  const { t } = useTranslation();
  return (
    <EcranEmpile titre={t('accueil.notifications')}>
      <EnConstruction />
    </EcranEmpile>
  );
}
