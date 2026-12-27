import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Bandeau } from '@/components/ui/Bandeau';
import { Feuille } from '@/components/ui/Feuille';
import { Pression } from '@/components/ui/Pression';
import { Texte } from '@/components/ui/Texte';
import { useEnLigne } from '@/services/reseau';
import { creerStyles, radius, space, useTheme } from '@/theme';
import { OPERATIONS, type CleOperation } from './operations';

interface PropsFeuilleEchanger {
  ouverte: boolean;
  surFermeture: () => void;
}

export function FeuilleEchanger({ ouverte, surFermeture }: PropsFeuilleEchanger) {
  const styles = useStyles();
  const { couleurs } = useTheme();
  const { t } = useTranslation();
  const enLigne = useEnLigne();

  const choisir = (operation: CleOperation) => {
    surFermeture();
    router.push({ pathname: '/echanger/[operation]', params: { operation } });
  };

  return (
    <Feuille ouverte={ouverte} surFermeture={surFermeture} titre={t('echanger.titre')}>
      {!enLigne && (
        <View style={styles.avertissement}>
          <Bandeau ton="neutre" texte={t('reseau.operationsIndisponibles')} />
        </View>
      )}
      <View style={styles.grille}>
        {OPERATIONS.map(({ cle, icone: IconeOperation }, i) => {
          const principale = i === 0;
          const titre = t(`echanger.${cle}.titre`);
          const texte = t(`echanger.${cle}.texte`);
          return (
            <Pression
              key={cle}
              disabled={!enLigne}
              accessibilityLabel={`${titre}, ${texte}`}
              accessibilityState={{ disabled: !enLigne }}
              onPress={() => choisir(cle)}
              style={[styles.carte, principale && styles.cartePrincipale, !enLigne && styles.desactivee]}
            >
              <View style={[styles.icone, principale && styles.iconePrincipale]}>
                <IconeOperation size={22} weight="bold" color={principale ? couleurs.onPrimary : couleurs.text} />
              </View>
              <Texte variante="subtitle">{titre}</Texte>
              <Texte variante="label" couleur="text3" style={styles.texte}>
                {texte}
              </Texte>
            </Pression>
          );
        })}
      </View>
    </Feuille>
  );
}

const useStyles = creerStyles(({ couleurs, relief }) => ({
  avertissement: { marginBottom: space[2] },
  grille: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  carte: {
    flexGrow: 1,
    flexBasis: '45%',
    minHeight: 126,
    padding: 15,
    borderRadius: radius.lg,
    backgroundColor: couleurs.surface,
    ...relief,
  },
  cartePrincipale: { borderWidth: 1.5, borderColor: couleurs.primary },
  desactivee: { opacity: 0.5 },
  icone: {
    width: 44,
    height: 44,
    marginBottom: space[2],
    borderRadius: radius.md,
    backgroundColor: couleurs.surface2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconePrincipale: { backgroundColor: couleurs.primary },
  texte: { fontFamily: 'Figtree_400Regular' },
}));
