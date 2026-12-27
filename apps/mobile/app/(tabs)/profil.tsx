import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { EcranOnglet } from '@/components/metier/Ecran';
import { Carte, LigneListe, PastilleIcone } from '@/components/ui/Carte';
import { Texte } from '@/components/ui/Texte';
import { SunIcon } from '@/components/ui/icones';
import { space } from '@/theme';

export default function EcranProfil() {
  const { t } = useTranslation();
  return (
    <EcranOnglet titre={t('navigation.profil')}>
      <View style={{ gap: space[1] }}>
        <Texte variante="overline" couleur="text3">
          {t('profil.preferences')}
        </Texte>
        <Carte style={{ paddingVertical: space[0] }}>
          <LigneListe
            derniere
            visuel={<PastilleIcone icone={SunIcon} />}
            titre={t('profil.apparence.titre')}
            onPress={() => router.push('/profil/apparence')}
          />
        </Carte>
      </View>
    </EcranOnglet>
  );
}
