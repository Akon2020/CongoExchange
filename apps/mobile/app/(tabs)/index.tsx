import { useTranslation } from 'react-i18next';
import { EcranOnglet } from '@/components/metier/Ecran';
import { EnConstruction } from '@/components/metier/EnConstruction';

export default function EcranAccueil() {
  const { t } = useTranslation();
  return (
    <EcranOnglet titre={t('navigation.accueil')}>
      <EnConstruction />
    </EcranOnglet>
  );
}
