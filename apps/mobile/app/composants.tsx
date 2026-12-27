import { useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { EcranEmpile } from '@/components/metier/Ecran';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton } from '@/components/ui/Bouton';
import { Carte, LigneListe, PastilleIcone } from '@/components/ui/Carte';
import { Champ } from '@/components/ui/Champ';
import { CaseACocher, Interrupteur, Puce, Segments } from '@/components/ui/Controles';
import { Progression, Squelette, SuiviEtapes } from '@/components/ui/Etats';
import { EtiquetteStatut } from '@/components/ui/EtiquetteStatut';
import { Texte } from '@/components/ui/Texte';
import { EnvelopeSimpleIcon, ShoppingCartIcon } from '@/components/ui/icones';
import { operationStatus, space, type OperationStatus } from '@/theme';

function Bloc({ titre, children }: { titre: string; children: ReactNode }) {
  return (
    <View style={{ gap: space[1] }}>
      <Texte variante="label" couleur="text2">
        {titre}
      </Texte>
      {children}
    </View>
  );
}

/** Galerie interne, inaccessible dans les versions publiées : compare les composants aux planches du design system. */
export default function EcranComposants() {
  const [active, setActive] = useState(true);
  const [segment, setSegment] = useState<'acheter' | 'vendre'>('acheter');
  return (
    <EcranEmpile titre="Composants">
      <Bloc titre="Boutons">
        <Bouton libelle="Continuer" />
        <Bouton libelle="Annuler" variante="secondaire" />
        <Bouton libelle="Voir les frais" variante="contour" />
        <Bouton libelle="Supprimer" variante="danger" />
        <Bouton libelle="Désactivé" disabled />
        <Bouton libelle="Envoi..." chargement />
      </Bloc>
      <Bloc titre="Champs">
        <Champ libelle="Adresse email" icone={EnvelopeSimpleIcon} placeholder="Adresse email" />
        <Champ libelle="Champ valide" defaultValue="client@exemple.com" valide />
        <Champ libelle="Champ en erreur" defaultValue="client@exemple" erreur="Adresse email incomplète." />
        <Champ libelle="Champ désactivé" defaultValue="+243 000 000 000" desactive />
      </Bloc>
      <Bloc titre="Contrôles">
        <Segments
          libelle="Type d'opération"
          options={[
            { valeur: 'acheter', libelle: 'Acheter' },
            { valeur: 'vendre', libelle: 'Vendre' },
          ]}
          valeur={segment}
          surChangement={setSegment}
        />
        <View style={{ flexDirection: 'row', gap: space[1] }}>
          <Puce libelle="Populaires" active={active} onPress={() => setActive(true)} />
          <Puce libelle="Favoris" active={!active} onPress={() => setActive(false)} />
        </View>
        <Interrupteur libelle="Notifications" valeur={active} surChangement={setActive} />
        <CaseACocher libelle="Rester connecté" valeur={active} surChangement={setActive} />
      </Bloc>
      <Bloc titre="Statuts d'opération">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space[1] }}>
          {(Object.keys(operationStatus) as OperationStatus[]).map((statut) => (
            <EtiquetteStatut key={statut} statut={statut} />
          ))}
        </View>
      </Bloc>
      <Bloc titre="Bandeaux">
        <Bandeau texte="Le taux est garanti." />
        <Bandeau ton="attention" texte="Réseau Tron (TRC20) uniquement." />
        <Bandeau ton="erreur" texte="Code incorrect." />
        <Bandeau ton="succes" texte="Dépôt confirmé et crédité." />
      </Bloc>
      <Bloc titre="Listes, suivi et chargement">
        <Carte>
          <LigneListe
            derniere
            visuel={<PastilleIcone icone={ShoppingCartIcon} />}
            titre="Achat USDT"
            detail="Airtel Money"
            fin={<EtiquetteStatut statut="enVerification" />}
          />
        </Carte>
        <Carte>
          <SuiviEtapes
            etapes={[
              { titre: 'Ordre créé', detail: '09:10', etat: 'faite' },
              { titre: 'Vérification du paiement', detail: 'En cours', etat: 'enCours' },
              { titre: 'Envoi des USDT', etat: 'aVenir' },
            ]}
          />
        </Carte>
        <Progression etape={2} total={3} libelle="Étape 2 sur 3" nomEtape="Adresse" />
        <Carte style={{ gap: space[1] }}>
          <Squelette largeur="60%" hauteur={12} />
          <Squelette largeur="40%" hauteur={10} />
        </Carte>
      </Bloc>
    </EcranEmpile>
  );
}
