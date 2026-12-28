import { useTranslation } from 'react-i18next';
import { Bandeau } from '@/components/ui/Bandeau';
import { Pression } from '@/components/ui/Pression';
import { Texte } from '@/components/ui/Texte';
import { WifiSlashIcon } from '@/components/ui/icones';
import { usePreferences } from '@/services/preferences';
import { useEnLigne, verifierConnexion } from '@/services/reseau';
import { estMemeJour, formaterDateHeure, formaterHeure } from '@/utils/format';

export function BandeauHorsConnexion({ dateDonnees }: { dateDonnees?: number }) {
  const { t } = useTranslation();
  const langue = usePreferences((etat) => etat.langue);
  if (useEnLigne()) return null;
  const date = dateDonnees ? new Date(dateDonnees) : null;
  const moment = date && (estMemeJour(date, new Date()) ? formaterHeure(date, langue) : formaterDateHeure(date, langue));
  return (
    <Bandeau
      ton="attention"
      icone={WifiSlashIcon}
      texte={moment ? t('reseau.horsConnexionDate', { moment }) : t('reseau.horsConnexion')}
      action={
        <Pression hitSlop={14} onPress={() => void verifierConnexion()}>
          <Texte variante="label" couleur="warning">
            {t('commun.reessayer')}
          </Texte>
        </Pression>
      }
    />
  );
}
