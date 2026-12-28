import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { ActionsRapides } from '@/components/metier/ActionsRapides';
import { SqueletteLignes } from '@/components/metier/Chargement';
import { EcranEmpile } from '@/components/metier/Ecran';
import { Lecture } from '@/components/metier/Lecture';
import { BoutonRond } from '@/components/ui/Bouton';
import { Carte } from '@/components/ui/Carte';
import { EtatVide, SqueletteBloc } from '@/components/ui/Etats';
import { LigneDetail } from '@/components/ui/LigneDetail';
import { LogoCrypto } from '@/components/ui/LogoCrypto';
import { Texte } from '@/components/ui/Texte';
import { InfoIcon, WalletIcon } from '@/components/ui/icones';
import { useEcrireDevise, usePortefeuille, useVoile, type Actif } from '@/features/actifs/requetes';
import { OperationsRecentes } from '@/features/operations/OperationsRecentes';
import { usePreferences } from '@/services/preferences';
import { space } from '@/theme';
import { formaterPrix, formaterQuantite } from '@/utils/montants';

export default function EcranActif() {
  const { t } = useTranslation();
  const adresse = useLocalSearchParams<{ symbole: string }>();
  const symbole = adresse.symbole.toUpperCase();
  const portefeuille = usePortefeuille();
  const connu = portefeuille.data?.actifs.find((actif) => actif.symbole === symbole);
  return (
    <EcranEmpile
      titre={connu?.nom ?? symbole}
      dateDonnees={portefeuille.dataUpdatedAt}
      fin={
        connu && (
          <BoutonRond
            libelle={t('portefeuille.actif.voirCours', { nom: connu.nom })}
            icone={InfoIcon}
            onPress={() => router.push({ pathname: '/marches/[symbole]', params: { symbole } })}
          />
        )
      }
    >
      <Lecture
        requete={portefeuille}
        attente={
          <>
            <SqueletteBloc hauteur={160} />
            <SqueletteLignes nombre={3} />
          </>
        }
      >
        {({ codeDevise }) =>
          connu ? (
            <Contenu actif={connu} codeDevise={codeDevise} />
          ) : (
            <EtatVide
              icone={WalletIcon}
              titre={t('portefeuille.actif.absent')}
              texte={t('portefeuille.vide.texte')}
            />
          )
        }
      </Lecture>
    </EcranEmpile>
  );
}

function Contenu({ actif, codeDevise }: { actif: Actif; codeDevise: string }) {
  const { t } = useTranslation();
  const langue = usePreferences((etat) => etat.langue);
  const ecrire = useEcrireDevise();
  const voiler = useVoile();
  const { symbole, disponible, enAttente, valeur, prixUsd } = actif;
  const quantite = (montant: string) => voiler(formaterQuantite(montant, langue));
  return (
    <>
      <View style={{ alignItems: 'center', gap: space[1] }}>
        <LogoCrypto symbole={symbole} taille={60} />
        <View accessible style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
          <Texte variante="display" numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.3} style={{ flexShrink: 1 }}>
            {quantite(disponible)}
          </Texte>
          <Texte variante="h3">{symbole}</Texte>
        </View>
        <Texte variante="bodySmall" couleur="text2">
          {valeur ? `≈ ${voiler(ecrire(valeur, codeDevise).complet)}` : t('marches.sansCours')}
        </Texte>
      </View>
      <Carte style={{ paddingVertical: space[0] }}>
        <LigneDetail
          libelle={t('portefeuille.actif.disponible')}
          valeur={`${quantite(disponible)}\u00a0${symbole}`}
        />
        <LigneDetail libelle={t('portefeuille.actif.enCours')} valeur={`${quantite(enAttente)}\u00a0${symbole}`} />
        <LigneDetail
          derniere
          libelle={t('portefeuille.actif.cours')}
          valeur={prixUsd ? `1 ${symbole} = ${formaterPrix(prixUsd, langue)}\u00a0$` : t('marches.sansCours')}
        />
      </Carte>
      <ActionsRapides cles={['deposer', 'retirer', 'vendre', 'convertir']} />
      <OperationsRecentes
        titre={t('portefeuille.actif.historique', { symbole })}
        vide={t('portefeuille.actif.vide')}
        symbole={symbole}
      />
    </>
  );
}
