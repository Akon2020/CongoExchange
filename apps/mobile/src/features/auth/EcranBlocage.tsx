import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { EcranEtat } from '@/components/metier/EcranEtat';
import { Bouton } from '@/components/ui/Bouton';
import { LockSimpleIcon } from '@/components/ui/icones';
import { usePreferences } from '@/services/preferences';
import { formaterHeure } from '@/utils/format';
import { BoutonAssistance } from '../configuration/BoutonAssistance';

export function EcranBlocage({ minutes, fin }: { minutes: number; fin: Date }) {
  const { t } = useTranslation();
  const langue = usePreferences((etat) => etat.langue);
  return (
    <EcranEtat
      icone={LockSimpleIcon}
      ton="danger"
      titre={t('authentification.blocage.titre')}
      texte={t('authentification.blocage.texte', { minutes })}
      note={t('authentification.blocage.fin', { heure: formaterHeure(fin, langue) })}
    >
      <Bouton
        libelle={t('authentification.blocage.reinitialiser')}
        onPress={() => router.push('/mot-de-passe-oublie')}
      />
      <BoutonAssistance />
    </EcranEtat>
  );
}
