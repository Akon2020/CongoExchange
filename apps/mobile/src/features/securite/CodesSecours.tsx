import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { TitrePage } from '@/components/metier/TitrePage';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton } from '@/components/ui/Bouton';
import { CaseACocher } from '@/components/ui/Controles';
import { Texte } from '@/components/ui/Texte';
import { creerStyles, radius, space } from '@/theme';
import { BoutonCopier } from './BoutonCopier';

/** Affichés une seule fois : il faut confirmer les avoir gardés avant de continuer. */
export function CodesSecours({ codes, surFin }: { codes: string[]; surFin: () => void }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const [gardes, setGardes] = useState(false);
  return (
    <>
      <TitrePage titre={t('securite.codes.gardez')} texte={t('securite.codes.texte')} />
      <View style={styles.grille}>
        {codes.map((code) => (
          <View key={code} style={styles.code}>
            <Texte variante="subtitle" centre selectable>
              {code}
            </Texte>
          </View>
        ))}
      </View>
      <BoutonCopier texte={codes.join('\n')} />
      <Bandeau ton="attention" texte={t('securite.codes.avertissement')} />
      <CaseACocher libelle={t('securite.codes.enregistres')} valeur={gardes} surChangement={setGardes} />
      <Bouton libelle={t('securite.codes.terminer')} disabled={!gardes} onPress={surFin} />
    </>
  );
}

const useStyles = creerStyles(({ couleurs }) => ({
  grille: { flexDirection: 'row', flexWrap: 'wrap', gap: space[1] },
  code: {
    flexGrow: 1,
    flexBasis: '45%',
    paddingVertical: space[2],
    borderRadius: radius.sm,
    backgroundColor: couleurs.surface2,
  },
}));
