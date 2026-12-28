import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Pression } from '@/components/ui/Pression';
import { Texte } from '@/components/ui/Texte';
import { EyeIcon, EyeSlashIcon } from '@/components/ui/icones';
import { usePreferences } from '@/services/preferences';
import { useTheme } from '@/theme';
import { useEcrireDevise, useVoile, type Portefeuille } from './requetes';

/** Libellé du solde, suivi de l'œil qui cache ou montre tous les montants personnels. */
export function BoutonMasquer({ libelle, surNuit = false }: { libelle: string; surNuit?: boolean }) {
  const { t } = useTranslation();
  const { couleurs } = useTheme();
  const masques = usePreferences((etat) => etat.soldesMasques);
  const Oeil = masques ? EyeSlashIcon : EyeIcon;
  const couleur = surNuit ? 'rgba(255,255,255,0.75)' : couleurs.text2;
  return (
    <Pression
      accessibilityRole="switch"
      accessibilityLabel={t('portefeuille.masquer')}
      accessibilityState={{ checked: masques }}
      hitSlop={14}
      onPress={() => usePreferences.setState({ soldesMasques: !masques })}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start' }}
    >
      <Texte variante="label" style={{ color: couleur, fontFamily: 'Figtree_500Medium' }}>
        {libelle}
      </Texte>
      <Oeil size={18} color={couleur} />
    </Pression>
  );
}

/** Valeur en grand, avec le symbole de la devise mis à part. */
export function ValeurTotale({ portefeuille, surNuit = false }: { portefeuille: Portefeuille; surNuit?: boolean }) {
  const { nombre, symbole } = useEcrireDevise()(portefeuille.valeurTotale, portefeuille.codeDevise);
  const voiler = useVoile();
  return (
    <View accessible style={{ flexShrink: 1, flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
      <Texte
        variante="amountXL"
        couleur={surNuit ? 'onBrand' : 'text'}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.5}
        maxFontSizeMultiplier={1.3}
        style={{ flexShrink: 1 }}
      >
        {voiler(nombre)}
      </Texte>
      <Texte variante="h2" couleur={surNuit ? 'primary' : 'primaryText'} maxFontSizeMultiplier={1.3}>
        {symbole}
      </Texte>
    </View>
  );
}

/** Même valeur dans la devise du pays : « ≈ 240 000 FC ». `null` si elle est déjà affichée. */
export function useEquivalent({ equivalentLocal }: Portefeuille): string | null {
  const ecrire = useEcrireDevise();
  const voiler = useVoile();
  if (!equivalentLocal) return null;
  const { nombre, symbole } = ecrire(equivalentLocal.valeurTotale, equivalentLocal.codeDevise);
  return `≈ ${voiler(nombre)}\u00a0${symbole}`;
}
