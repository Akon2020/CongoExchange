import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { ChampRecherche } from '@/components/ui/ChampRecherche';
import { Radio } from '@/components/ui/Controles';
import { Feuille } from '@/components/ui/Feuille';
import { LogoCrypto } from '@/components/ui/LogoCrypto';
import { Pression } from '@/components/ui/Pression';
import { Texte } from '@/components/ui/Texte';
import { simplifier } from '@/features/actifs/filtres';
import { useMarches } from '@/features/actifs/requetes';
import { usePreferences } from '@/services/preferences';
import { creerStyles, size, space } from '@/theme';
import { formaterPrix } from '@/utils/montants';
import { PuceUnite } from './elements';
import type { Crypto } from './requetes';

interface PropsChoix {
  libelle: string;
  options: Crypto[];
  crypto: Crypto;
  surChoix: (symbole: string) => void;
  /** Sous le symbole : le nom de la crypto par défaut. */
  detail?: string;
}

/** Crypto d'un montant. La puce ouvre la liste dès qu'il y a un choix. */
export function ChoixCrypto({ libelle, options, crypto, surChoix, detail }: PropsChoix) {
  const [ouverte, setOuverte] = useState(false);
  return (
    <>
      <PuceUnite
        libelle={libelle}
        visuel={<LogoCrypto symbole={crypto.symbole} taille={32} />}
        titre={crypto.symbole}
        detail={detail ?? crypto.nom}
        onPress={options.length > 1 ? () => setOuverte(true) : undefined}
      />
      <Feuille ouverte={ouverte} surFermeture={() => setOuverte(false)} titre={libelle} hauteur="75%">
        {ouverte && (
          <Liste
            libelle={libelle}
            options={options}
            actuelle={crypto.symbole}
            surChoix={(symbole) => {
              setOuverte(false);
              surChoix(symbole);
            }}
          />
        )}
      </Feuille>
    </>
  );
}

interface PropsListe {
  libelle: string;
  options: Crypto[];
  actuelle: string;
  surChoix: (symbole: string) => void;
}

function Liste({ libelle, options, actuelle, surChoix }: PropsListe) {
  const styles = useStyles();
  const { t } = useTranslation();
  const langue = usePreferences((etat) => etat.langue);
  const { data: marches } = useMarches();
  const [recherche, setRecherche] = useState('');
  const filtre = simplifier(recherche.trim());
  const visibles = options.filter(({ symbole, nom }) => simplifier(`${symbole} ${nom}`).includes(filtre));
  return (
    <>
      <ChampRecherche libelle={t('echange.rechercher')} valeur={recherche} surChangement={setRecherche} />
      <View accessibilityRole="radiogroup" accessibilityLabel={libelle}>
        {visibles.map(({ symbole, nom }) => {
          const prix = marches?.find((marche) => marche.symbole === symbole)?.prixUsd;
          const cours = prix ? `${formaterPrix(prix, langue)}\u00a0$` : undefined;
          return (
            <Pression
              key={symbole}
              accessibilityRole="radio"
              accessibilityLabel={[nom, symbole, cours].filter(Boolean).join(', ')}
              accessibilityState={{ checked: symbole === actuelle }}
              onPress={() => surChoix(symbole)}
              style={styles.ligne}
            >
              <LogoCrypto symbole={symbole} taille={40} />
              <View style={styles.textes}>
                <Texte variante="subtitle">{nom}</Texte>
                <Texte variante="caption" couleur="text2">
                  {symbole}
                </Texte>
              </View>
              {cours && <Texte variante="label">{cours}</Texte>}
              <Radio actif={symbole === actuelle} />
            </Pression>
          );
        })}
      </View>
      {visibles.length === 0 && (
        <Texte variante="bodySmall" couleur="text2" centre style={styles.vide}>
          {t('echange.aucuneCrypto')}
        </Texte>
      )}
    </>
  );
}

const useStyles = creerStyles(() => ({
  ligne: { minHeight: size.listRow, flexDirection: 'row', alignItems: 'center', gap: space[2] },
  textes: { flex: 1 },
  vide: { paddingVertical: space[5] },
}));
