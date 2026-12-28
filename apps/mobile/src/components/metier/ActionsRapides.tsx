import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { ActionRonde } from '@/components/ui/ActionRonde';
import { OPERATIONS, ouvrirOperation, useOperationsOuvertes, type CleOperation } from './operations';

interface PropsActions {
  cles: CleOperation[];
  /** Sur la carte de solde, sombre dans les deux thèmes. */
  surNuit?: boolean;
}

/** Rangée de raccourcis vers les opérations. Hors de la carte de solde, le premier ressort. */
export function ActionsRapides({ cles, surNuit = false }: PropsActions) {
  const { t } = useTranslation();
  const ouvertes = useOperationsOuvertes();
  return (
    <View style={{ flexDirection: 'row' }}>
      {OPERATIONS.filter(({ cle }) => cles.includes(cle))
        .sort((a, b) => cles.indexOf(a.cle) - cles.indexOf(b.cle))
        .map(({ cle, icone }, i) => (
          <ActionRonde
            key={cle}
            style={surNuit ? 'nuit' : i === 0 ? 'principal' : 'neutre'}
            libelle={t(`echanger.${cle}.titre`)}
            icone={icone}
            desactive={!ouvertes}
            onPress={() => ouvrirOperation(cle)}
          />
        ))}
    </View>
  );
}
