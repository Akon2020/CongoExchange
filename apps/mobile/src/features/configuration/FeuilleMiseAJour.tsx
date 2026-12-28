import { usePathname } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Bouton } from '@/components/ui/Bouton';
import { PastilleIcone } from '@/components/ui/Carte';
import { Feuille } from '@/components/ui/Feuille';
import { Texte } from '@/components/ui/Texte';
import { SparkleIcon } from '@/components/ui/icones';
import { ouvrirStore } from '@/config/application';
import { usePreferences } from '@/services/preferences';
import { space } from '@/theme';
import { useMiseAJour } from './useParametres';

/** Propose une nouvelle version, une seule fois par version et seulement sur l'accueil. */
export function FeuilleMiseAJour({ masquee }: { masquee: boolean }) {
  const { t } = useTranslation();
  const surAccueil = usePathname() === '/';
  const versionIgnoree = usePreferences((etat) => etat.versionIgnoree);
  const miseAJour = useMiseAJour();
  const version = miseAJour?.type === 'disponible' ? miseAJour.derniere : null;
  const ouverte = version !== null && version !== versionIgnoree && surAccueil && !masquee;

  const ignorer = () => usePreferences.setState({ versionIgnoree: version });
  if (!miseAJour) return null;
  return (
    <Feuille ouverte={ouverte} surFermeture={ignorer} titre={t('miseAJour.disponible.titre', { version })}>
      <View style={{ gap: space[2] }}>
        <Texte variante="bodySmall" couleur="text2">
          {miseAJour.message || t('miseAJour.disponible.texte')}
        </Texte>
        {miseAJour.nouveautes.map((nouveaute, i) => (
          <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: space[2], minHeight: 40 }}>
            <PastilleIcone icone={SparkleIcon} ton="marque" />
            <Texte variante="bodySmall" style={{ flex: 1 }}>
              {nouveaute}
            </Texte>
          </View>
        ))}
        <View style={{ gap: space[1], marginTop: space[2] }}>
          {ouvrirStore && <Bouton libelle={t('miseAJour.mettreAJour')} onPress={ouvrirStore} />}
          <Bouton libelle={t('miseAJour.plusTard')} variante="contour" onPress={ignorer} />
        </View>
      </View>
    </Feuille>
  );
}
