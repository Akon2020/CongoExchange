import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Share, View } from 'react-native';
import { SqueletteLignes } from '@/components/metier/Chargement';
import { EcranEmpile } from '@/components/metier/Ecran';
import { Lecture } from '@/components/metier/Lecture';
import { ouvrirOperation, useOperationsOuvertes } from '@/components/metier/operations';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton, BoutonRond } from '@/components/ui/Bouton';
import { Carte } from '@/components/ui/Carte';
import { EtiquetteStatut } from '@/components/ui/EtiquetteStatut';
import { SqueletteBloc, SuiviEtapes } from '@/components/ui/Etats';
import { LogoCrypto } from '@/components/ui/LogoCrypto';
import { Texte } from '@/components/ui/Texte';
import { ShareNetworkIcon } from '@/components/ui/icones';
import { BoutonAssistance } from '@/features/configuration/BoutonAssistance';
import { CodeRetrait } from '@/features/operations/CodeRetrait';
import { Complement } from '@/features/operations/Complement';
import { Declaree } from '@/features/operations/Declaree';
import { EnvoiVente } from '@/features/operations/EnvoiVente';
import { estFinie } from '@/features/operations/etapes';
import { BoutonCopie, Lignes } from '@/features/operations/Lignes';
import { PaiementAchat } from '@/features/operations/PaiementAchat';
import { useOperation, type DetailOperation } from '@/features/operations/requetes';
import { useEtapes } from '@/features/operations/suivi';
import { estSansSuite, useDecrireOperation } from '@/features/operations/textes';
import { usePreferences } from '@/services/preferences';
import { space } from '@/theme';
import { formaterDate, formaterHeure } from '@/utils/format';

export default function EcranDetailOperation() {
  const { t } = useTranslation();
  const adresse = useLocalSearchParams<{ reference: string; nouvelle?: string }>();
  const reference = adresse.reference.toUpperCase();
  const requete = useOperation(reference);
  const { data: operation } = requete;
  // Vrai à la fin d'un parcours, jusqu'à ce que le client demande le suivi.
  const [confirmee, setConfirmee] = useState(adresse.nouvelle === '1');
  const confirmer = () => setConfirmee(true);

  if (operation?.statut === 'enAttentePaiement') {
    if (operation.type === 'achat') return <PaiementAchat operation={operation} surDeclaration={confirmer} />;
    if (operation.type === 'vente') return <EnvoiVente operation={operation} surDeclaration={confirmer} />;
  }
  if (operation?.statut === 'initie' && operation.type === 'retrait') {
    return <CodeRetrait operation={operation} surConfirmation={confirmer} />;
  }
  if (operation && confirmee && !estFinie(operation.statut)) {
    return <Declaree operation={operation} surSuivi={() => setConfirmee(false)} />;
  }
  return (
    <EcranEmpile
      titre={t('operations.titreDetail')}
      dateDonnees={requete.dataUpdatedAt}
      fin={operation && <Partage operation={operation} />}
      pied={operation && <Suite operation={operation} />}
    >
      <Lecture
        requete={requete}
        attente={
          <>
            <SqueletteBloc hauteur={160} />
            <SqueletteLignes nombre={4} />
          </>
        }
      >
        {(donnees) => <Contenu operation={donnees} />}
      </Lecture>
    </EcranEmpile>
  );
}

function Contenu({ operation }: { operation: DetailOperation }) {
  const { t } = useTranslation();
  const langue = usePreferences((etat) => etat.langue);
  const { titre, montant, couleur, barre } = useDecrireOperation()(operation);
  const etapes = useEtapes(operation);
  const { reference, statut, type, symbole, reseau, motifEchec, txid, lienExplorateur } = operation;
  const date = new Date(operation.dateCreation);
  return (
    <>
      <View style={{ alignItems: 'center', gap: space[1] }}>
        <LogoCrypto symbole={symbole} taille={56} reseau={reseau?.code} />
        <Texte variante="bodySmall" couleur="text2" style={{ marginTop: 4 }}>
          {titre}
        </Texte>
        <Texte
          variante="h1"
          couleur={couleur}
          centre
          style={{ fontSize: 32, lineHeight: 38, textDecorationLine: barre ? 'line-through' : 'none' }}
        >
          {montant}
        </Texte>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: space[1] }}>
          <EtiquetteStatut statut={statut} />
          <Texte variante="caption" couleur="text2">
            {formaterDate(date, langue)} · {formaterHeure(date, langue)}
          </Texte>
        </View>
      </View>
      <Complement operation={operation} />
      <Carte>
        <SuiviEtapes etapes={etapes} />
      </Carte>
      {motifEchec && <Bandeau ton={statut === 'echoue' ? 'erreur' : 'neutre'} texte={motifEchec} />}
      {type === 'achat' && statut === 'annule' && <Bandeau ton="neutre" texte={t('operations.payeQuandMeme')} />}
      <Carte style={{ paddingVertical: space[0] }}>
        <Lignes operation={operation} />
      </Carte>
      {txid && lienExplorateur && (
        <Bouton
          libelle={t('operations.ouvrirTransaction')}
          variante="secondaire"
          onPress={() => void Linking.openURL(lienExplorateur).catch(() => undefined)}
        />
      )}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Texte variante="label" couleur="text2" style={{ fontFamily: 'Figtree_400Regular' }}>
          {t('operations.ordre', { reference })}
        </Texte>
        <BoutonCopie valeur={reference} libelle={t('operations.copierReference')} avecTexte />
      </View>
    </>
  );
}

function Partage({ operation }: { operation: DetailOperation }) {
  const { t } = useTranslation();
  const { titre, montant } = useDecrireOperation()(operation);
  const message = [
    `${titre} : ${montant}`,
    t(`statuts.${operation.statut}`),
    t('operations.ordre', { reference: operation.reference }),
  ].join('\n');
  return (
    <BoutonRond
      libelle={t('operations.partager')}
      icone={ShareNetworkIcon}
      onPress={() => void Share.share({ message }).catch(() => undefined)}
    />
  );
}

/** Refaire un achat ou une vente une fois terminés, et joindre l'assistance dans tous les cas. */
function Suite({ operation }: { operation: DetailOperation }) {
  const { t } = useTranslation();
  const ouvertes = useOperationsOuvertes();
  const { type, dateFin } = operation;
  const action = type === 'achat' ? 'acheter' : type === 'vente' ? 'vendre' : null;
  const recommencer = action === 'acheter' ? 'recommencerAcheter' : 'recommencerVendre';
  return (
    <>
      {action && (dateFin || estSansSuite(operation)) && (
        <Bouton
          libelle={t(`operations.suite.${estSansSuite(operation) ? recommencer : action}`)}
          disabled={!ouvertes}
          onPress={() => ouvrirOperation(action)}
        />
      )}
      <BoutonAssistance variante="contour" />
    </>
  );
}
