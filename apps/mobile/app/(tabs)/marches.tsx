import { useTranslation } from 'react-i18next';
import { EcranOnglet } from '@/components/metier/Ecran';
import { EnConstruction } from '@/components/metier/EnConstruction';

export default function EcranMarches() {
  const { t } = useTranslation();
  return (
    <EcranOnglet titre={t('navigation.marches')}>
      <EnConstruction />
    </EcranOnglet>
  );
}
