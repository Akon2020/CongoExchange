import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Courbe } from '@/components/ui/Courbe';
import { Etiquette } from '@/components/ui/Etiquette';
import { LogoCrypto } from '@/components/ui/LogoCrypto';
import { Pression } from '@/components/ui/Pression';
import { Texte } from '@/components/ui/Texte';
import { usePreferences } from '@/services/preferences';
import { useEnLigne } from '@/services/reseau';
import { creerStyles, size, space } from '@/theme';
import { formaterPrix, formaterVariation } from '@/utils/montants';
import type { Marche } from './requetes';
import { Variation } from './Variation';

export const estSuiviSeul = ({ achatActif, venteActive }: Pick<Marche, 'achatActif' | 'venteActive'>) =>
  !achatActif && !venteActive;

interface PropsLigneMarche {
  marche: Marche;
  /** Version de l'accueil : nom d'abord et petite courbe. */
  resume?: boolean;
}

export function LigneMarche({ marche, resume = false }: PropsLigneMarche) {
  const styles = useStyles();
  const { t } = useTranslation();
  const langue = usePreferences((etat) => etat.langue);
  const enLigne = useEnLigne();
  const { symbole, nom, prixUsd, variation24h, courbe7j } = marche;
  const prix = prixUsd ? `${formaterPrix(prixUsd, langue)}\u00a0$` : t('marches.sansCours');
  const suiviSeul = !resume && estSuiviSeul(marche);
  const lecture = [
    nom,
    symbole,
    suiviSeul && t('marches.suivi'),
    prix,
    variation24h && t('marches.variation', { variation: formaterVariation(variation24h, langue) }),
  ];
  const textePrix = (
    <Texte variante="subtitle" couleur={prixUsd && enLigne ? 'text' : 'text2'}>
      {prix}
    </Texte>
  );
  return (
    <Pression
      accessibilityLabel={lecture.filter(Boolean).join(', ')}
      onPress={() => router.push({ pathname: '/marches/[symbole]', params: { symbole } })}
      style={styles.ligne}
    >
      <LogoCrypto symbole={symbole} />
      <View style={styles.textes}>
        <View style={styles.nom}>
          <Texte variante="subtitle" numberOfLines={1} style={{ flexShrink: 1 }}>
            {resume ? nom : symbole}
          </Texte>
          {suiviSeul && <Etiquette ton="neutral" libelle={t('marches.suiviSeul')} />}
        </View>
        <Texte variante="label" couleur="text3" numberOfLines={1} style={styles.detail}>
          {resume ? symbole : nom}
        </Texte>
      </View>
      {resume ? (
        <>
          <Courbe valeurs={courbe7j} enBaisse={variation24h?.startsWith('-') ?? false} largeur={64} hauteur={28} />
          <View style={styles.fin}>
            {textePrix}
            {variation24h && <Variation pourcentage={variation24h} />}
          </View>
        </>
      ) : (
        <>
          {textePrix}
          {variation24h && <Variation pourcentage={variation24h} pastille />}
        </>
      )}
    </Pression>
  );
}

const useStyles = creerStyles(() => ({
  ligne: { minHeight: size.listRow, flexDirection: 'row', alignItems: 'center', gap: space[2] },
  textes: { flex: 1 },
  nom: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  detail: { fontFamily: 'Figtree_400Regular' },
  fin: { minWidth: 92, alignItems: 'flex-end' },
}));
