import { useTranslation } from 'react-i18next';
import { Bandeau } from '@/components/ui/Bandeau';
import { CalendarBlankIcon, WrenchIcon } from '@/components/ui/icones';
import { useMaintenance } from '@/features/configuration/useParametres';
import { usePreferences } from '@/services/preferences';
import { estMemeJour, formaterDateHeure, formaterHeure, formaterJour } from '@/utils/format';

/** Maintenance prévue ou en cours, réglée dans le back-office. */
export function BandeauMaintenance() {
  const { t } = useTranslation();
  const langue = usePreferences((etat) => etat.langue);
  const maintenance = useMaintenance();
  if (!maintenance) return null;
  if (maintenance.type === 'enCours') {
    return <Bandeau ton="attention" icone={WrenchIcon} texte={maintenance.message || t('maintenance.bandeau')} />;
  }
  const { debut, fin } = maintenance;
  return (
    <Bandeau
      ton="attention"
      icone={CalendarBlankIcon}
      texte={
        estMemeJour(debut, fin)
          ? t('maintenance.prevue', {
              jour: formaterJour(debut, langue),
              debut: formaterHeure(debut, langue),
              fin: formaterHeure(fin, langue),
            })
          : t('maintenance.prevueLongue', {
              debut: formaterDateHeure(debut, langue),
              fin: formaterDateHeure(fin, langue),
            })
      }
    />
  );
}
