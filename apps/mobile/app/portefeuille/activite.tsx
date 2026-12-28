import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, ScrollView, View } from 'react-native';
import { SqueletteLignes } from '@/components/metier/Chargement';
import { EcranEmpile } from '@/components/metier/Ecran';
import { Lecture } from '@/components/metier/Lecture';
import { Bouton, BoutonRond } from '@/components/ui/Bouton';
import { ChampRecherche } from '@/components/ui/ChampRecherche';
import { Puce } from '@/components/ui/Controles';
import { EtatVide } from '@/components/ui/Etats';
import { Pression } from '@/components/ui/Pression';
import { Texte } from '@/components/ui/Texte';
import { ClockCounterClockwiseIcon, FunnelIcon, FunnelSimpleIcon, MagnifyingGlassIcon, XIcon } from '@/components/ui/icones';
import { useMarches } from '@/features/actifs/requetes';
import { FeuilleFiltres } from '@/features/operations/FeuilleFiltres';
import { grouperParDate, preciserRecherche, SANS_FILTRE, versApi, type FiltresActivite } from '@/features/operations/filtres';
import { LigneOperation } from '@/features/operations/LigneOperation';
import { useActivite, type Operation } from '@/features/operations/requetes';
import { useRetarde } from '@/hooks/useRetarde';
import { usePreferences } from '@/services/preferences';
import { creerStyles, radius, space, useTheme } from '@/theme';
import { formaterMois } from '@/utils/format';

const TYPES_RAPIDES = ['achat', 'vente', 'depot', 'retrait'] as const;

export default function EcranActivite() {
  const { t } = useTranslation();
  const adresse = useLocalSearchParams<{ symbole?: string }>();
  const { data: marches } = useMarches();
  const [filtres, setFiltres] = useState(SANS_FILTRE);
  const [symbole, setSymbole] = useState(adresse.symbole);
  const [recherche, setRecherche] = useState<string | null>(null);
  const [reglage, setReglage] = useState(false);
  const autres = { symbole, recherche: preciserRecherche(useRetarde(recherche ?? ''), marches) };
  const activite = useActivite({ ...versApi(filtres), ...autres });
  const estFiltree = [versApi(filtres), autres].flatMap(Object.values).some(Boolean);

  const effacer = () => {
    setFiltres(SANS_FILTRE);
    setSymbole(undefined);
    setRecherche(null);
  };
  const suite = () => {
    if (activite.hasNextPage && !activite.isFetching && !activite.isFetchNextPageError) void activite.fetchNextPage();
  };

  return (
    <EcranEmpile
      titre={t('operations.activite')}
      dateDonnees={activite.dataUpdatedAt}
      surFin={suite}
      fin={
        <BoutonRond
          libelle={t(recherche === null ? 'operations.rechercher' : 'commun.fermer')}
          icone={recherche === null ? MagnifyingGlassIcon : XIcon}
          onPress={() => setRecherche(recherche === null ? '' : null)}
        />
      }
    >
      {recherche !== null && (
        <ChampRecherche
          autoFocus
          libelle={t('operations.rechercher')}
          valeur={recherche}
          surChangement={setRecherche}
        />
      )}
      <FiltresRapides
        filtres={filtres}
        surChangement={setFiltres}
        symbole={symbole}
        surRetraitSymbole={() => setSymbole(undefined)}
        surReglage={() => setReglage(true)}
      />
      <Lecture requete={activite} attente={<SqueletteLignes nombre={6} />}>
        {({ pages }) => {
          const operations = pages.flatMap(({ donnees }) => donnees);
          if (operations.length > 0) return <Groupes operations={operations} />;
          return estFiltree ? (
            <EtatVide
              icone={FunnelIcon}
              titre={t('operations.aucune.titre')}
              texte={t('operations.aucune.texte')}
              action={<Bouton libelle={t('operations.aucune.effacer')} onPress={effacer} />}
            />
          ) : (
            <EtatVide
              icone={ClockCounterClockwiseIcon}
              titre={t('operations.vide.titre')}
              texte={t('operations.vide.texte')}
            />
          );
        }}
      </Lecture>
      {activite.isFetchingNextPage && <ActivityIndicator accessibilityLabel={t('commun.chargement')} />}
      {activite.isFetchNextPageError && (
        <Bouton
          libelle={t('commun.reessayer')}
          variante="secondaire"
          onPress={() => void activite.fetchNextPage()}
        />
      )}
      <FeuilleFiltres
        ouverte={reglage}
        surFermeture={() => setReglage(false)}
        filtres={filtres}
        autres={autres}
        surApplication={(choix) => {
          setFiltres(choix);
          setReglage(false);
        }}
      />
    </EcranEmpile>
  );
}

function Groupes({ operations }: { operations: Operation[] }) {
  const { t } = useTranslation();
  const langue = usePreferences((etat) => etat.langue);
  return grouperParDate(operations).map((groupe) => (
    <View key={groupe.cle} style={{ gap: space[0] }}>
      <Texte variante="overline" couleur="text3" accessibilityRole="header">
        {groupe.estAujourdhui ? t('operations.aujourdhui') : formaterMois(groupe.date, langue)}
      </Texte>
      <View>
        {groupe.operations.map((operation) => (
          <LigneOperation key={operation.reference} operation={operation} />
        ))}
      </View>
    </View>
  ));
}

interface PropsFiltresRapides {
  filtres: FiltresActivite;
  surChangement: (filtres: FiltresActivite) => void;
  symbole?: string;
  surRetraitSymbole: () => void;
  surReglage: () => void;
}

/** Types courants, filtres actifs à retirer d'un geste, et accès au réglage complet. */
function FiltresRapides({ filtres, surChangement, symbole, surRetraitSymbole, surReglage }: PropsFiltresRapides) {
  const styles = useStyles();
  const { couleurs } = useTheme();
  const { t } = useTranslation();
  const { types, statut, periode } = filtres;
  const actifs = [
    symbole && { libelle: symbole, retirer: surRetraitSymbole },
    ...types
      .filter((type) => !TYPES_RAPIDES.some((rapide) => rapide === type))
      .map((type) => ({
        libelle: t(`operations.types.${type}`),
        retirer: () => surChangement({ ...filtres, types: types.filter((autre) => autre !== type) }),
      })),
    statut !== 'tous' && {
      libelle: t(`operations.statuts.${statut}`),
      retirer: () => surChangement({ ...filtres, statut: 'tous' }),
    },
    periode !== 'toutes' && {
      libelle: t(`operations.periodes.${periode}`),
      retirer: () => surChangement({ ...filtres, periode: 'toutes' }),
    },
  ].filter((filtre) => !!filtre);
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.rangee}
      contentContainerStyle={styles.contenu}
    >
      <Pression
        accessibilityLabel={t('operations.filtrer')}
        hitSlop={8}
        onPress={surReglage}
        style={styles.reglage}
      >
        <FunnelSimpleIcon size={16} color={couleurs.text2} weight="bold" />
      </Pression>
      {actifs.map(({ libelle, retirer }) => (
        <Puce
          key={libelle}
          active
          signe="croix"
          libelle={libelle}
          nom={t('operations.retirer', { filtre: libelle })}
          onPress={retirer}
        />
      ))}
      <Puce
        libelle={t('operations.tout')}
        active={types.length === 0}
        onPress={() => surChangement({ ...filtres, types: [] })}
      />
      {TYPES_RAPIDES.map((type) => (
        <Puce
          key={type}
          libelle={t(`operations.types.${type}`)}
          active={types.includes(type)}
          onPress={() => surChangement({ ...filtres, types: [type] })}
        />
      ))}
    </ScrollView>
  );
}

const useStyles = creerStyles(({ couleurs }) => ({
  rangee: { flexGrow: 0, marginHorizontal: -space.screenPadding },
  contenu: { gap: space[1], paddingHorizontal: space.screenPadding },
  reglage: {
    width: 44,
    height: 34,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: couleurs.surface2,
  },
}));
