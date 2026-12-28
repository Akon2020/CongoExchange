import { useTranslation } from 'react-i18next';
import { Image, View } from 'react-native';
import { EcranEtat } from '@/components/metier/EcranEtat';
import { Bouton } from '@/components/ui/Bouton';
import { Carte } from '@/components/ui/Carte';
import { Texte } from '@/components/ui/Texte';
import { ouvrirStore, PLATEFORME } from '@/config/application';
import { useRetourMateriel } from '@/hooks/useRetourMateriel';
import { creerStyles, radius, space } from '@/theme';
import { BoutonAssistance } from './BoutonAssistance';
import type { EtatVersion } from './etats';

/** Couvre l'application tant que la version installée n'est plus acceptée. Aucune action ne permet de passer. */
export function EcranMiseAJour({ installee, minimale, derniere }: EtatVersion) {
  const styles = useStyles();
  const { t } = useTranslation();
  useRetourMateriel(() => undefined);

  const versions = [
    { cle: 'installee', numero: installee },
    { cle: 'minimale', numero: minimale },
    { cle: 'derniere', numero: derniere },
  ] as const;
  const lignes = versions.filter(({ numero }) => numero !== null);
  return (
    <EcranEtat
      icone={<Image source={require('../../../assets/images/icon.png')} style={styles.icone} accessible={false} />}
      titre={t('miseAJour.obligatoire.titre')}
      texte={t('miseAJour.obligatoire.texte')}
      carte={
        <Carte style={styles.carte}>
          {lignes.map(({ cle, numero }, i) => (
            <View key={cle} accessible style={[styles.ligne, i > 0 && styles.separateur]}>
              <Texte variante="bodySmall" couleur="text2">
                {t(`miseAJour.versions.${cle}`)}
              </Texte>
              <Texte variante="bodySmall" style={cle === 'derniere' ? styles.derniere : styles.numero}>
                {numero}
              </Texte>
            </View>
          ))}
        </Carte>
      }
    >
      <Texte variante="caption" couleur="text2" centre>
        {t('miseAJour.obligatoire.note')}
      </Texte>
      {ouvrirStore ? (
        <Bouton libelle={t(`miseAJour.store.${PLATEFORME}`)} onPress={ouvrirStore} />
      ) : (
        <BoutonAssistance />
      )}
    </EcranEtat>
  );
}

const useStyles = creerStyles(({ couleurs }) => ({
  icone: { width: 96, height: 96, borderRadius: radius.xl },
  carte: { paddingVertical: space[1] },
  ligne: {
    minHeight: 44,
    paddingVertical: space[2],
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space[2],
  },
  separateur: { borderTopWidth: 1, borderTopColor: couleurs.divider },
  numero: { fontFamily: 'Figtree_600SemiBold' },
  derniere: { fontFamily: 'Figtree_800ExtraBold' },
}));
