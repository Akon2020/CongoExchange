import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { LogoCrypto } from '@/components/ui/LogoCrypto';
import { Pression } from '@/components/ui/Pression';
import { Texte } from '@/components/ui/Texte';
import { usePreferences } from '@/services/preferences';
import { creerStyles, size, space } from '@/theme';
import { formaterQuantite } from '@/utils/montants';
import { useEcrireDevise, useVoile, type Actif } from './requetes';

export function LigneActif({ actif, codeDevise }: { actif: Actif; codeDevise: string }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const langue = usePreferences((etat) => etat.langue);
  const ecrire = useEcrireDevise();
  const voiler = useVoile();
  const { symbole, nom, disponible, enAttente, valeur } = actif;
  const quantite = voiler(formaterQuantite(disponible, langue));
  const estimation = valeur ? voiler(ecrire(valeur, codeDevise).complet) : t('marches.sansCours');
  const attente =
    enAttente !== '0' && t('portefeuille.enAttente', { montant: voiler(formaterQuantite(enAttente, langue)) });
  return (
    <Pression
      accessibilityLabel={[nom, `${quantite} ${symbole}`, attente, estimation].filter(Boolean).join(', ')}
      onPress={() => router.push({ pathname: '/portefeuille/actif/[symbole]', params: { symbole } })}
      style={styles.ligne}
    >
      <LogoCrypto symbole={symbole} />
      <View style={{ flex: 1 }}>
        <Texte variante="subtitle">{nom}</Texte>
        <Texte variante="label" couleur="text3" style={styles.detail}>
          {[symbole, attente].filter(Boolean).join(' · ')}
        </Texte>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Texte variante="subtitle">{quantite}</Texte>
        <Texte variante="label" couleur="text3" style={styles.detail}>
          {estimation}
        </Texte>
      </View>
    </Pression>
  );
}

const useStyles = creerStyles(() => ({
  ligne: { minHeight: size.listRow, flexDirection: 'row', alignItems: 'center', gap: space[2] },
  detail: { fontFamily: 'Figtree_400Regular' },
}));
