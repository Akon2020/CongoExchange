import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { SqueletteLignes } from '@/components/metier/Chargement';
import { EcranEmpile } from '@/components/metier/Ecran';
import { Lecture } from '@/components/metier/Lecture';
import { ouvrirOperation, useOperationsOuvertes } from '@/components/metier/operations';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton } from '@/components/ui/Bouton';
import { Carte } from '@/components/ui/Carte';
import { Puce } from '@/components/ui/Controles';
import { Courbe } from '@/components/ui/Courbe';
import { EtatVide, SqueletteBloc } from '@/components/ui/Etats';
import { LigneDetail } from '@/components/ui/LigneDetail';
import { LogoCrypto } from '@/components/ui/LogoCrypto';
import { Pression } from '@/components/ui/Pression';
import { Texte } from '@/components/ui/Texte';
import { ChartLineUpIcon, StarIcon } from '@/components/ui/icones';
import { estSuiviSeul } from '@/features/actifs/LigneMarche';
import { useFavoris, useHistorique, useMarche, type PeriodeCours } from '@/features/actifs/requetes';
import { Variation } from '@/features/actifs/Variation';
import { usePreferences } from '@/services/preferences';
import type { components } from '@/services/api/schema';
import { radius, space, useTheme } from '@/theme';
import { formaterPrix } from '@/utils/montants';

type DetailMarche = components['schemas']['Marche'];

export default function EcranCrypto() {
  const adresse = useLocalSearchParams<{ symbole: string }>();
  const symbole = adresse.symbole.toUpperCase();
  const requete = useMarche(symbole);
  const { data: marche } = requete;
  return (
    <EcranEmpile
      dateDonnees={requete.dataUpdatedAt}
      fin={marche && <Etoile marche={marche} />}
      pied={marche && <Actions marche={marche} />}
    >
      <Lecture requete={requete} attente={<SqueletteLignes nombre={4} />}>
        {(donnees) => <Contenu marche={donnees} />}
      </Lecture>
    </EcranEmpile>
  );
}

function Etoile({ marche: { symbole, nom } }: { marche: DetailMarche }) {
  const { t } = useTranslation();
  const { couleurs } = useTheme();
  const { favoris, basculer } = useFavoris();
  const actif = favoris?.includes(symbole) ?? false;
  return (
    <Pression
      accessibilityRole="switch"
      accessibilityLabel={t('marches.favori', { nom })}
      accessibilityState={{ checked: actif, disabled: !favoris }}
      disabled={!favoris}
      hitSlop={2}
      onPress={() => basculer(symbole)}
      style={{
        width: 44,
        height: 44,
        borderRadius: radius.full,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: actif ? couleurs.primarySoft : couleurs.surface2,
      }}
    >
      <StarIcon size={20} color={actif ? couleurs.primaryText : couleurs.text} weight={actif ? 'fill' : 'bold'} />
    </Pression>
  );
}

function Contenu({ marche }: { marche: DetailMarche }) {
  const { t } = useTranslation();
  const langue = usePreferences((etat) => etat.langue);
  const { symbole, nom, prixUsd, variation24h, plusHaut24hUsd, plusBas24hUsd, rangCapitalisation } = marche;
  const prix = (valeur: string | null) =>
    valeur ? `${formaterPrix(valeur, langue)}\u00a0$` : t('marches.indisponible');
  return (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
        <LogoCrypto symbole={symbole} taille={44} />
        <View style={{ flex: 1 }}>
          <Texte variante="h3" accessibilityRole="header">
            {nom}
          </Texte>
          <Texte variante="label" couleur="text2" style={{ fontFamily: 'Figtree_400Regular' }}>
            {symbole} · {t(marche.achatActif ? 'marches.disponible' : 'marches.suivi')}
          </Texte>
        </View>
      </View>
      <View style={{ gap: space[1], alignItems: 'flex-start' }}>
        {prixUsd ? (
          <View accessible style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
            <Texte variante="amountXL" maxFontSizeMultiplier={1.3}>
              {formaterPrix(prixUsd, langue)}
            </Texte>
            <Texte variante="h3">$</Texte>
          </View>
        ) : (
          <Texte variante="h2" couleur="text2">
            {t('marches.sansCours')}
          </Texte>
        )}
        {variation24h && <Variation pourcentage={variation24h} pastille />}
      </View>
      <Graphique symbole={symbole} nom={nom} />
      <Carte style={{ paddingVertical: space[0] }}>
        <LigneDetail libelle={t('marches.plusHaut')} valeur={prix(plusHaut24hUsd)} />
        <LigneDetail libelle={t('marches.plusBas')} valeur={prix(plusBas24hUsd)} />
        <LigneDetail
          derniere
          libelle={t('marches.rang')}
          valeur={
            rangCapitalisation ? t('marches.numero', { rang: rangCapitalisation }) : t('marches.indisponible')
          }
        />
      </Carte>
      {estSuiviSeul(marche) && <Bandeau texte={t('marches.nonPropose', { nom })} />}
    </>
  );
}

const PERIODES = ['1h', '24h', '7j', '1m', '1a'] as const satisfies PeriodeCours[];
const HAUTEUR = 220;

function Graphique({ symbole, nom }: { symbole: string; nom: string }) {
  const { t } = useTranslation();
  const langue = usePreferences((etat) => etat.langue);
  const [periode, setPeriode] = useState<(typeof PERIODES)[number]>('24h');
  const [largeur, setLargeur] = useState(0);
  const historique = useHistorique(symbole, periode);
  return (
    <View style={{ gap: space[2] }}>
      <View
        style={{ minHeight: HAUTEUR, justifyContent: 'center' }}
        onLayout={({ nativeEvent }) => setLargeur(nativeEvent.layout.width)}
      >
        <Lecture requete={historique} attente={<SqueletteBloc hauteur={HAUTEUR} />}>
          {(points) => {
            const [premier, dernier] = [points[0], points.at(-1)];
            if (points.length < 2 || !premier || !dernier) {
              return (
                <EtatVide
                  icone={ChartLineUpIcon}
                  titre={t('marches.graphique.vide')}
                  texte={t('marches.graphique.videTexte')}
                />
              );
            }
            return (
              <View
                accessible
                accessibilityRole="image"
                accessibilityLabel={t('marches.graphique.resume', {
                  nom,
                  debut: `${formaterPrix(premier.prixUsd, langue)} $`,
                  fin: `${formaterPrix(dernier.prixUsd, langue)} $`,
                })}
              >
                {largeur > 0 && (
                  <Courbe
                    detaillee
                    valeurs={points.map(({ prixUsd }) => prixUsd)}
                    enBaisse={Number(dernier.prixUsd) < Number(premier.prixUsd)}
                    largeur={largeur}
                    hauteur={HAUTEUR}
                  />
                )}
              </View>
            );
          }}
        </Lecture>
      </View>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={t('marches.periode')}
        style={{ flexDirection: 'row', justifyContent: 'space-between' }}
      >
        {PERIODES.map((nomPeriode) => (
          <Puce
            key={nomPeriode}
            libelle={t(`marches.periodes.${nomPeriode}`)}
            nom={t(`marches.periodesLues.${nomPeriode}`)}
            active={nomPeriode === periode}
            onPress={() => setPeriode(nomPeriode)}
          />
        ))}
      </View>
    </View>
  );
}

function Actions({ marche }: { marche: DetailMarche }) {
  const { t } = useTranslation();
  const ouvertes = useOperationsOuvertes();
  if (estSuiviSeul(marche)) {
    return (
      <Bouton
        libelle={t('marches.voirDisponibles')}
        variante="secondaire"
        onPress={() => router.navigate('/marches')}
      />
    );
  }
  return (
    <View style={{ flexDirection: 'row', gap: space[2] }}>
      {marche.venteActive && (
        <View style={{ flex: 1 }}>
          <Bouton
            libelle={t('echanger.vendre.titre')}
            variante="secondaire"
            disabled={!ouvertes}
            onPress={() => ouvrirOperation('vendre', marche.symbole)}
          />
        </View>
      )}
      {marche.achatActif && (
        <View style={{ flex: 1 }}>
          <Bouton
            libelle={t('echanger.acheter.titre')}
            disabled={!ouvertes}
            onPress={() => ouvrirOperation('acheter', marche.symbole)}
          />
        </View>
      )}
    </View>
  );
}
