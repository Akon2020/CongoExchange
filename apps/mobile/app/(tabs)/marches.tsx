import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';
import { SqueletteLignes } from '@/components/metier/Chargement';
import { EcranOnglet } from '@/components/metier/Ecran';
import { Lecture } from '@/components/metier/Lecture';
import { BoutonRond } from '@/components/ui/Bouton';
import { ChampRecherche } from '@/components/ui/ChampRecherche';
import { Puce } from '@/components/ui/Controles';
import { EtatVide } from '@/components/ui/Etats';
import { Pression } from '@/components/ui/Pression';
import { Texte } from '@/components/ui/Texte';
import { ChartLineUpIcon, MagnifyingGlassIcon, StarIcon } from '@/components/ui/icones';
import { chercherMarches, filtrerMarches, type FiltreMarches } from '@/features/actifs/filtres';
import { LigneMarche } from '@/features/actifs/LigneMarche';
import { useFavoris, useMarches, type Marche } from '@/features/actifs/requetes';
import { creerStyles, size, space } from '@/theme';

const FILTRES = ['tous', 'favoris', 'hausses', 'baisses', 'volume'] as const satisfies FiltreMarches[];

export default function EcranMarches() {
  const { t } = useTranslation();
  const adresse = useLocalSearchParams<{ filtre?: string }>();
  const marches = useMarches();
  const { favoris } = useFavoris();
  const [recherche, setRecherche] = useState('');
  const [filtre, setFiltre] = useState<(typeof FILTRES)[number]>(
    FILTRES.find((nom) => nom === adresse.filtre) ?? 'tous',
  );
  const texte = recherche.trim();

  return (
    <EcranOnglet
      titre={t('navigation.marches')}
      dateDonnees={marches.dataUpdatedAt}
      fin={
        <BoutonRond libelle={t('marches.favorisSeuls')} icone={StarIcon} onPress={() => setFiltre('favoris')} />
      }
    >
      <ChampRecherche libelle={t('marches.rechercher')} valeur={recherche} surChangement={setRecherche} />
      {!texte && <Filtres filtre={filtre} surChangement={setFiltre} />}
      <Lecture requete={marches} attente={<SqueletteLignes nombre={8} />}>
        {(donnees) => {
          const visibles = texte ? chercherMarches(donnees, texte) : filtrerMarches(donnees, filtre, favoris);
          if (visibles.length > 0) return <Liste marches={visibles} />;
          if (texte) {
            return <SansResultat recherche={texte} populaires={donnees.slice(0, 4)} surChoix={setRecherche} />;
          }
          const cle = filtre === 'favoris' ? 'sansFavori' : 'vide';
          return (
            <EtatVide
              icone={filtre === 'favoris' ? StarIcon : ChartLineUpIcon}
              titre={t(`marches.${cle}.titre`)}
              texte={t(`marches.${cle}.texte`)}
            />
          );
        }}
      </Lecture>
    </EcranOnglet>
  );
}

function Liste({ marches }: { marches: Marche[] }) {
  const { t } = useTranslation();
  return (
    <View>
      <View
        style={{ flexDirection: 'row', justifyContent: 'space-between' }}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <Texte variante="caption" couleur="text2">
          {t('marches.nom')}
        </Texte>
        <Texte variante="caption" couleur="text2">
          {t('marches.prixVariation')}
        </Texte>
      </View>
      {marches.map((marche) => (
        <LigneMarche key={marche.symbole} marche={marche} />
      ))}
    </View>
  );
}

interface PropsFiltres {
  filtre: (typeof FILTRES)[number];
  surChangement: (filtre: (typeof FILTRES)[number]) => void;
}

function Filtres({ filtre, surChangement }: PropsFiltres) {
  const styles = useStyles();
  const { t } = useTranslation();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityRole="tablist"
      accessibilityLabel={t('marches.filtres.libelle')}
      style={styles.onglets}
      contentContainerStyle={styles.contenuOnglets}
    >
      {FILTRES.map((nom) => {
        const actif = nom === filtre;
        return (
          <Pression
            key={nom}
            accessibilityRole="tab"
            accessibilityState={{ selected: actif }}
            onPress={() => surChangement(nom)}
            style={[styles.onglet, actif && styles.ongletActif]}
          >
            <Texte variante="label" couleur={actif ? 'text' : 'text2'} style={{ fontSize: 14 }}>
              {t(`marches.filtres.${nom}`)}
            </Texte>
          </Pression>
        );
      })}
    </ScrollView>
  );
}

interface PropsSansResultat {
  recherche: string;
  populaires: Marche[];
  surChoix: (symbole: string) => void;
}

function SansResultat({ recherche, populaires, surChoix }: PropsSansResultat) {
  const { t } = useTranslation();
  return (
    <>
      <EtatVide
        icone={MagnifyingGlassIcon}
        titre={t('marches.sansResultat.titre', { recherche })}
        texte={t('marches.sansResultat.texte')}
      />
      <View style={{ gap: space[1] }}>
        <Texte variante="overline" couleur="text3" accessibilityRole="header">
          {t('marches.sansResultat.populaires')}
        </Texte>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[1] }}>
          {populaires.map(({ symbole }) => (
            <Puce key={symbole} libelle={symbole} onPress={() => surChoix(symbole)} />
          ))}
        </View>
      </View>
    </>
  );
}

const useStyles = creerStyles(({ couleurs }) => ({
  onglets: { flexGrow: 0, borderBottomWidth: 1, borderBottomColor: couleurs.border },
  contenuOnglets: { flexGrow: 1, gap: space[4] },
  onglet: {
    minHeight: size.touchMin,
    justifyContent: 'center',
    borderBottomWidth: 3,
    borderBottomColor: 'transparent',
  },
  ongletActif: { borderBottomColor: couleurs.primary },
}));
