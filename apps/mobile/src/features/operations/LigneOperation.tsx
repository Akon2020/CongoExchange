import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { PastilleIcone } from '@/components/ui/Carte';
import { EtiquetteStatut } from '@/components/ui/EtiquetteStatut';
import { Pression } from '@/components/ui/Pression';
import { Texte } from '@/components/ui/Texte';
import { creerStyles, size, space } from '@/theme';
import type { Operation } from './requetes';
import { ICONES_OPERATION, useDateOperation, useDecrireOperation } from './textes';

export const ouvrirDetail = ({ reference }: Pick<Operation, 'reference'>) =>
  router.push({ pathname: '/portefeuille/operation/[reference]', params: { reference } });

export function LigneOperation({ operation }: { operation: Operation }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { titre, moyen, montant, couleur, barre } = useDecrireOperation()(operation);
  const date = useDateOperation()(operation.dateCreation);
  return (
    <Pression
      accessibilityLabel={[titre, moyen, date, montant, t(`statuts.${operation.statut}`)].join(', ')}
      onPress={() => ouvrirDetail(operation)}
      style={styles.ligne}
    >
      <PastilleIcone icone={ICONES_OPERATION[operation.type]} />
      <View style={styles.textes}>
        <Texte variante="subtitle" numberOfLines={1}>
          {titre}
        </Texte>
        <Texte variante="label" couleur="text3" style={styles.detail}>
          {moyen} · {date}
        </Texte>
      </View>
      <View style={styles.fin}>
        <Texte variante="subtitle" couleur={couleur} style={barre && styles.barre}>
          {montant}
        </Texte>
        <View>
          <EtiquetteStatut statut={operation.statut} />
        </View>
      </View>
    </Pression>
  );
}

const useStyles = creerStyles(() => ({
  ligne: { minHeight: size.listRow, paddingVertical: space[0], flexDirection: 'row', alignItems: 'center', gap: space[2] },
  textes: { flex: 1 },
  detail: { fontFamily: 'Figtree_400Regular' },
  fin: { alignItems: 'flex-end', gap: 4 },
  barre: { textDecorationLine: 'line-through' },
}));
