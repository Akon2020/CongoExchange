import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';
import { SqueletteLignes } from '@/components/metier/Chargement';
import { EcranOnglet } from '@/components/metier/Ecran';
import { EnTeteSection } from '@/components/metier/EnTeteSection';
import { Lecture } from '@/components/metier/Lecture';
import { Bandeau } from '@/components/ui/Bandeau';
import { BoutonRond } from '@/components/ui/Bouton';
import { Puce } from '@/components/ui/Controles';
import { SqueletteBloc } from '@/components/ui/Etats';
import { Texte } from '@/components/ui/Texte';
import { BellIcon, HeadsetIcon, ProhibitIcon } from '@/components/ui/icones';
import { BienDemarrer } from '@/features/accueil/BienDemarrer';
import { RappelAchat } from '@/features/accueil/RappelAchat';
import { CarteSolde } from '@/features/actifs/CarteSolde';
import { filtrerMarches } from '@/features/actifs/filtres';
import { LigneMarche } from '@/features/actifs/LigneMarche';
import { estNul, useFavoris, useMarches, usePortefeuille } from '@/features/actifs/requetes';
import { useCompte } from '@/features/compte/useCompte';
import { useAssistance } from '@/features/configuration/BoutonAssistance';
import { useAchatEnAttente, useOperationsRecentes } from '@/features/operations/requetes';
import { usePreferences } from '@/services/preferences';
import { useEnLigne } from '@/services/reseau';
import { brand, radius, space } from '@/theme';
import { formaterHeure, initiales } from '@/utils/format';

export default function EcranAccueil() {
  const { t } = useTranslation();
  const enLigne = useEnLigne();
  const contacter = useAssistance();
  const compte = useCompte();
  const portefeuille = usePortefeuille();
  const recentes = useOperationsRecentes(1);
  const { data: achat } = useAchatEnAttente();
  // Un client sans solde ni opération voit par où commencer.
  const estNouveau = recentes.data?.total === 0 && portefeuille.data?.actifs.every(estNul) === true;

  return (
    <EcranOnglet
      titre={t('navigation.accueil')}
      entete={<Salutation compte={compte.data} />}
      fin={
        <>
          {contacter && <BoutonRond libelle={t('accueil.assistance')} icone={HeadsetIcon} onPress={contacter} />}
          <BoutonRond
            libelle={t('accueil.notifications')}
            icone={BellIcon}
            onPress={() => router.push('/notifications')}
          />
        </>
      }
      dateDonnees={portefeuille.dataUpdatedAt}
    >
      <Lecture requete={portefeuille} attente={<SqueletteBloc hauteur={244} />}>
        {(donnees) => <CarteSolde portefeuille={donnees} dateLecture={portefeuille.dataUpdatedAt} />}
      </Lecture>
      {!enLigne && <Bandeau ton="neutre" icone={ProhibitIcon} texte={t('reseau.operationsIndisponibles')} />}
      {achat && <RappelAchat achat={achat} />}
      {estNouveau && compte.data && <BienDemarrer niveauVerification={compte.data.niveauVerification} />}
      <ApercuMarches />
    </EcranOnglet>
  );
}

function Salutation({ compte }: { compte?: { prenom: string; nom: string } }) {
  const { t } = useTranslation();
  return (
    <View
      accessible
      accessibilityRole="header"
      style={{ flex: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: space[2], paddingLeft: 4 }}
    >
      {compte && (
        <>
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: radius.full,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: brand.yellowKivu,
            }}
          >
            <Texte variante="subtitle" couleur="onPrimary" maxFontSizeMultiplier={1.2} importantForAccessibility="no">
              {initiales(compte.prenom, compte.nom)}
            </Texte>
          </View>
          <View style={{ flex: 1 }}>
            <Texte variante="caption" couleur="text2">
              {t('accueil.bonjour')}
            </Texte>
            <Texte variante="h3" numberOfLines={1}>
              {compte.prenom}
            </Texte>
          </View>
        </>
      )}
    </View>
  );
}

const FILTRES = ['populaires', 'favoris', 'hausses', 'baisses'] as const;
const NOMBRE = 5;

function ApercuMarches() {
  const { t } = useTranslation();
  const langue = usePreferences((etat) => etat.langue);
  const enLigne = useEnLigne();
  const marches = useMarches();
  const { favoris } = useFavoris();
  const [filtre, setFiltre] = useState<(typeof FILTRES)[number]>('populaires');
  return (
    <View style={{ gap: space[1] }}>
      <EnTeteSection titre={t('navigation.marches')} surToutVoir={() => router.navigate('/marches')} />
      {!enLigne && marches.data && (
        <Texte variante="caption" couleur="text2">
          {t('marches.enregistres', { heure: formaterHeure(new Date(marches.dataUpdatedAt), langue) })}
        </Texte>
      )}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        accessibilityLabel={t('marches.filtres.libelle')}
        style={{ marginHorizontal: -space.screenPadding }}
        contentContainerStyle={{ gap: space[1], paddingHorizontal: space.screenPadding }}
      >
        {FILTRES.map((nom) => (
          <Puce
            key={nom}
            libelle={t(`marches.filtres.${nom}`)}
            active={nom === filtre}
            onPress={() => setFiltre(nom)}
          />
        ))}
      </ScrollView>
      <Lecture requete={marches} attente={<SqueletteLignes nombre={NOMBRE} />}>
        {(donnees) => {
          const visibles = filtrerMarches(donnees, filtre, favoris).slice(0, NOMBRE);
          if (visibles.length > 0) {
            return visibles.map((marche) => <LigneMarche key={marche.symbole} marche={marche} resume />);
          }
          return (
            <Texte variante="bodySmall" couleur="text2" centre style={{ paddingVertical: space[4] }}>
              {t(filtre === 'favoris' ? 'marches.sansFavori.texte' : 'marches.vide.texte')}
            </Texte>
          );
        }}
      </Lecture>
    </View>
  );
}
