import { useTranslation } from 'react-i18next';
import { Bandeau } from '@/components/ui/Bandeau';
import { Pression } from '@/components/ui/Pression';
import { Texte } from '@/components/ui/Texte';
import { WifiSlashIcon } from '@/components/ui/icones';
import { useEnLigne, verifierConnexion } from '@/services/reseau';

export function BandeauHorsConnexion() {
  const { t } = useTranslation();
  if (useEnLigne()) return null;
  return (
    <Bandeau
      ton="attention"
      icone={WifiSlashIcon}
      texte={t('reseau.horsConnexion')}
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
