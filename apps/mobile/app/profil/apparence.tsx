import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { ChoixTheme } from '@/components/metier/ChoixTheme';
import { EcranEmpile } from '@/components/metier/Ecran';
import { Segments } from '@/components/ui/Controles';
import { Texte } from '@/components/ui/Texte';
import { usePreferences, type Langue } from '@/services/preferences';
import { space } from '@/theme';

// Chaque langue s'écrit dans sa propre langue, quel que soit le réglage actuel.
const LANGUES: { valeur: Langue; libelle: string }[] = [
  { valeur: 'fr', libelle: 'Français' },
  { valeur: 'en', libelle: 'English' },
];

export default function EcranApparence() {
  const { t } = useTranslation();
  const langue = usePreferences((etat) => etat.langue);
  return (
    <EcranEmpile titre={t('profil.apparence.titre')}>
      <View style={{ gap: space[2] }}>
        <Texte variante="label" couleur="text2">
          {t('profil.apparence.theme')}
        </Texte>
        <ChoixTheme />
        <Texte variante="label" couleur="text3" style={{ fontFamily: 'Figtree_400Regular' }}>
          {t('profil.apparence.aide')}
        </Texte>
      </View>
      <View style={{ gap: space[1], marginTop: space[1] }}>
        <Texte variante="label" couleur="text2">
          {t('profil.apparence.langue')}
        </Texte>
        <Segments
          libelle={t('profil.apparence.langue')}
          options={LANGUES}
          valeur={langue}
          surChangement={(choix) => usePreferences.setState({ langue: choix })}
        />
      </View>
    </EcranEmpile>
  );
}
