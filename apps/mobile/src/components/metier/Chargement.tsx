import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton } from '@/components/ui/Bouton';
import { Carte } from '@/components/ui/Carte';
import { Squelette } from '@/components/ui/Etats';
import { useMessageErreur } from '@/hooks/useErreurs';
import { size, space } from '@/theme';

/** Tient la place d'une carte de lignes pendant sa lecture. */
export function SqueletteLignes({ nombre }: { nombre: number }) {
  const { t } = useTranslation();
  return (
    <Carte accessible accessibilityLabel={t('commun.chargement')} style={{ paddingVertical: space[0] }}>
      {Array.from({ length: nombre }, (_, i) => (
        <View key={i} style={{ minHeight: size.listRow, flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
          <Squelette largeur={40} hauteur={40} />
          <View style={{ flex: 1, gap: space[1] }}>
            <Squelette largeur="55%" hauteur={12} />
            <Squelette largeur="35%" hauteur={10} />
          </View>
        </View>
      ))}
    </Carte>
  );
}

/** Lecture impossible : la cause et un nouvel essai. */
export function ErreurChargement({ erreur, surNouvelEssai }: { erreur: unknown; surNouvelEssai: () => unknown }) {
  const { t } = useTranslation();
  const messageErreur = useMessageErreur();
  return (
    <View style={{ gap: space[2] }}>
      <Bandeau ton="erreur" texte={messageErreur(erreur)} />
      <Bouton libelle={t('commun.reessayer')} variante="secondaire" onPress={() => void surNouvelEssai()} />
    </View>
  );
}
