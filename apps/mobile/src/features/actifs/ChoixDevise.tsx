import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { Bandeau } from '@/components/ui/Bandeau';
import { Radio } from '@/components/ui/Controles';
import { Drapeau, paysDevise } from '@/components/ui/Drapeau';
import { Feuille } from '@/components/ui/Feuille';
import { Pression } from '@/components/ui/Pression';
import { Texte } from '@/components/ui/Texte';
import { CaretDownIcon } from '@/components/ui/icones';
import { useMessageErreur } from '@/hooks/useErreurs';
import { useEnLigne } from '@/services/reseau';
import { creerStyles, radius, size, space, useTheme } from '@/theme';
import { useChoixDevise, useDevises } from './requetes';

/** Devise d'affichage du client, enregistrée dans ses préférences. */
export function ChoixDevise({ codeDevise, surNuit = false }: { codeDevise: string; surNuit?: boolean }) {
  const styles = useStyles();
  const { couleurs } = useTheme();
  const { t } = useTranslation();
  const enLigne = useEnLigne();
  const { data: devises = [] } = useDevises();
  const choix = useChoixDevise();
  const messageErreur = useMessageErreur();
  const [ouverte, setOuverte] = useState(false);
  const couleur = surNuit ? 'onBrand' : 'text2';

  const choisir = (code: string) => {
    if (code === codeDevise) return setOuverte(false);
    choix.mutate(code, { onSuccess: () => setOuverte(false) });
  };

  return (
    <>
      <Pression
        accessibilityLabel={t('portefeuille.devise.choisir', { code: codeDevise })}
        accessibilityState={{ disabled: !enLigne }}
        disabled={!enLigne}
        hitSlop={9}
        onPress={() => {
          choix.reset();
          setOuverte(true);
        }}
        style={[styles.bouton, surNuit && styles.boutonNuit]}
      >
        <Texte variante="label" couleur={couleur}>
          {codeDevise}
        </Texte>
        <CaretDownIcon size={14} color={couleurs[couleur]} weight="bold" />
      </Pression>
      <Feuille ouverte={ouverte} surFermeture={() => setOuverte(false)} titre={t('portefeuille.devise.titre')}>
        <View accessibilityRole="radiogroup" accessibilityLabel={t('portefeuille.devise.titre')}>
          {devises.map(({ code, nom }) => {
            const actif = code === (choix.isPending ? choix.variables : codeDevise);
            return (
              <Pression
                key={code}
                accessibilityRole="radio"
                accessibilityLabel={`${nom}, ${code}`}
                accessibilityState={{ checked: actif, disabled: choix.isPending }}
                disabled={choix.isPending}
                onPress={() => choisir(code)}
                style={styles.ligne}
              >
                <Drapeau code={paysDevise(code)} />
                <View style={{ flex: 1 }}>
                  <Texte variante="subtitle">{code}</Texte>
                  <Texte variante="label" couleur="text3" style={{ fontFamily: 'Figtree_400Regular' }}>
                    {nom}
                  </Texte>
                </View>
                <Radio actif={actif} />
              </Pression>
            );
          })}
        </View>
        <View style={{ marginTop: space[2], gap: space[2] }}>
          {choix.error && <Bandeau ton="erreur" texte={messageErreur(choix.error)} />}
          <Texte variante="caption" couleur="text3">
            {t('portefeuille.devise.texte')}
          </Texte>
        </View>
      </Feuille>
    </>
  );
}

const useStyles = creerStyles(({ couleurs }) => ({
  bouton: {
    height: 30,
    paddingHorizontal: space[2],
    borderRadius: radius.full,
    backgroundColor: couleurs.surface2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  boutonNuit: { backgroundColor: 'rgba(255,255,255,0.12)' },
  ligne: { minHeight: size.listRow, flexDirection: 'row', alignItems: 'center', gap: space[3] },
}));
