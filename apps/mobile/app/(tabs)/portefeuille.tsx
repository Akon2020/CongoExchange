import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { ActionsRapides } from '@/components/metier/ActionsRapides';
import { SqueletteLignes } from '@/components/metier/Chargement';
import { EcranOnglet } from '@/components/metier/Ecran';
import { EnTeteSection } from '@/components/metier/EnTeteSection';
import { Lecture } from '@/components/metier/Lecture';
import { ouvrirOperation, useOperationsOuvertes } from '@/components/metier/operations';
import { Bouton, BoutonRond } from '@/components/ui/Bouton';
import { EtatVide, SqueletteBloc } from '@/components/ui/Etats';
import { Pression } from '@/components/ui/Pression';
import { Texte } from '@/components/ui/Texte';
import { CaretRightIcon, ClockCounterClockwiseIcon, GiftIcon, QrCodeIcon, WalletIcon } from '@/components/ui/icones';
import { ChoixDevise } from '@/features/actifs/ChoixDevise';
import { LigneActif } from '@/features/actifs/LigneActif';
import { estNul, useEcrireDevise, usePortefeuille, useVoile, type Portefeuille } from '@/features/actifs/requetes';
import { BoutonMasquer, useEquivalent, ValeurTotale } from '@/features/actifs/ValeurTotale';
import { useParametresPublics } from '@/features/configuration/useParametres';
import { OperationsRecentes } from '@/features/operations/OperationsRecentes';
import { creerStyles, radius, space, useTheme } from '@/theme';

export default function EcranPortefeuille() {
  const { t } = useTranslation();
  const portefeuille = usePortefeuille();
  return (
    <EcranOnglet
      titre={t('navigation.portefeuille')}
      dateDonnees={portefeuille.dataUpdatedAt}
      fin={
        <>
          <BoutonRond
            libelle={t('portefeuille.recevoir')}
            icone={QrCodeIcon}
            onPress={() => ouvrirOperation('deposer')}
          />
          <BoutonRond
            libelle={t('portefeuille.historique')}
            icone={ClockCounterClockwiseIcon}
            onPress={() => router.push('/portefeuille/activite')}
          />
        </>
      }
    >
      <Lecture
        requete={portefeuille}
        attente={
          <>
            <SqueletteBloc hauteur={112} />
            <SqueletteLignes nombre={4} />
          </>
        }
      >
        {(donnees) => <Contenu portefeuille={donnees} />}
      </Lecture>
    </EcranOnglet>
  );
}

function Contenu({ portefeuille }: { portefeuille: Portefeuille }) {
  const { t } = useTranslation();
  const ouvertes = useOperationsOuvertes();
  const equivalent = useEquivalent(portefeuille);
  const actifs = portefeuille.actifs.filter((actif) => !estNul(actif));
  return (
    <>
      <View style={{ gap: 4 }}>
        <BoutonMasquer libelle={t('portefeuille.valeurTotale')} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[2] }}>
          <ValeurTotale portefeuille={portefeuille} />
          <ChoixDevise codeDevise={portefeuille.codeDevise} />
        </View>
        {equivalent && (
          <Texte variante="bodySmall" couleur="text2">
            {equivalent}
          </Texte>
        )}
        {!portefeuille.estComplete && (
          <Texte variante="caption" couleur="text2">
            {t('portefeuille.incomplet')}
          </Texte>
        )}
      </View>
      <ActionsRapides cles={['deposer', 'retirer', 'envoyer', 'convertir']} />
      <GainsParrainage gains={portefeuille.gainsParrainage} vide={actifs.length === 0} />
      {actifs.length > 0 ? (
        <View style={{ gap: space[0] }}>
          <EnTeteSection titre={t('portefeuille.actifs')} />
          {actifs.map((actif) => (
            <LigneActif key={actif.symbole} actif={actif} codeDevise={portefeuille.codeDevise} />
          ))}
        </View>
      ) : (
        <EtatVide
          icone={WalletIcon}
          titre={t('portefeuille.vide.titre')}
          texte={t('portefeuille.vide.texte')}
          action={
            <View style={{ flexDirection: 'row', gap: space[2] }}>
              <View style={{ flex: 1 }}>
                <Bouton
                  libelle={t('echanger.deposer.titre')}
                  variante="secondaire"
                  disabled={!ouvertes}
                  onPress={() => ouvrirOperation('deposer')}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Bouton
                  libelle={t('echanger.acheter.titre')}
                  disabled={!ouvertes}
                  onPress={() => ouvrirOperation('acheter')}
                />
              </View>
            </View>
          }
        />
      )}
      <OperationsRecentes titre={t('operations.recente')} vide={actifs.length > 0 ? t('operations.vide.texte') : undefined} />
    </>
  );
}

function GainsParrainage({ gains, vide }: { gains: Portefeuille['gainsParrainage']; vide: boolean }) {
  const styles = useStyles();
  const { couleurs } = useTheme();
  const { t } = useTranslation();
  const ecrire = useEcrireDevise();
  const voiler = useVoile();
  const { data: parametres } = useParametresPublics();
  // Des gains déjà acquis restent visibles si le programme est arrêté ou le portefeuille vide.
  if ((vide || parametres?.['parrainage.actif'] !== true) && gains.montant === '0') return null;
  const detail = t('portefeuille.gains.detail', {
    montant: voiler(ecrire(gains.montant, gains.codeDevise).complet),
    count: gains.nombreFilleuls,
  });
  return (
    <Pression
      accessibilityLabel={`${t('portefeuille.gains.titre')}, ${detail}`}
      onPress={() => router.push('/profil/parrainage')}
      style={styles.gains}
    >
      <GiftIcon size={22} color={couleurs.primaryText} weight="fill" />
      <View style={{ flex: 1 }}>
        <Texte variante="subtitle" style={{ fontSize: 14, lineHeight: 18 }}>
          {t('portefeuille.gains.titre')}
        </Texte>
        <Texte variante="caption" couleur="text2" style={{ fontFamily: 'Figtree_400Regular' }}>
          {detail}
        </Texte>
      </View>
      <Texte variante="label" couleur="primaryText">
        {t(gains.montant === '0' ? 'portefeuille.gains.voir' : 'portefeuille.gains.retirer')}
      </Texte>
      <CaretRightIcon size={14} color={couleurs.primaryText} weight="bold" />
    </Pression>
  );
}

const useStyles = creerStyles(({ couleurs }) => ({
  gains: {
    minHeight: 56,
    paddingHorizontal: space[3],
    paddingVertical: space[1],
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    backgroundColor: couleurs.primarySoft,
  },
}));
