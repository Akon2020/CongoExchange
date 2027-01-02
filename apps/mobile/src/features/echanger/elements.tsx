import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { TextInput, View } from 'react-native';
import { SqueletteLignes } from '@/components/metier/Chargement';
import { EcranEmpile, revenir } from '@/components/metier/Ecran';
import { Lecture } from '@/components/metier/Lecture';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton, BoutonRond } from '@/components/ui/Bouton';
import { Carte } from '@/components/ui/Carte';
import { Segments } from '@/components/ui/Controles';
import { EtatVide, Progression } from '@/components/ui/Etats';
import { LigneDetail } from '@/components/ui/LigneDetail';
import { Pression } from '@/components/ui/Pression';
import { Texte } from '@/components/ui/Texte';
import {
  ArrowsDownUpIcon,
  CaretDownIcon,
  ClockCounterClockwiseIcon,
  LightningIcon,
  ProhibitIcon,
} from '@/components/ui/icones';
import type { DetailOperation } from '@/features/operations/requetes';
import { creerStyles, radius, space, typography, useTheme } from '@/theme';
import type { ChoixDeCrypto } from './useChoixCrypto';

/** Ouvre le suivi à la place du parcours : le retour ne ramène pas à un formulaire déjà envoyé. */
export const suivreNouvelle = ({ reference }: Pick<DetailOperation, 'reference'>) =>
  router.replace({ pathname: '/portefeuille/operation/[reference]', params: { reference, nouvelle: '1' } });

interface PropsEcran {
  titre: string;
  etape?: { numero: number; total: number; nom: string };
  surRetour?: () => void;
  pied?: ReactNode;
  children: ReactNode;
}

export function EcranParcours({ titre, etape, surRetour, pied, children }: PropsEcran) {
  const { t } = useTranslation();
  return (
    <EcranEmpile
      titre={titre}
      surRetour={surRetour ?? revenir}
      pied={pied}
      fin={
        (etape?.numero ?? 1) === 1 && (
          <BoutonRond
            libelle={t('operations.activite')}
            icone={ClockCounterClockwiseIcon}
            onPress={() => router.push('/portefeuille/activite')}
          />
        )
      }
    >
      {etape && (
        <Progression
          etape={etape.numero}
          total={etape.total}
          libelle={t('echange.etape', { etape: etape.numero, total: etape.total })}
          nomEtape={etape.nom}
        />
      )}
      {children}
    </EcranEmpile>
  );
}

/** Ce qui s'affiche tant qu'aucune crypto ne peut être proposée. */
export function AttenteCryptos({ choix: { requete }, titre }: { choix: ChoixDeCrypto; titre: string }) {
  const { t } = useTranslation();
  return (
    <EcranParcours titre={titre}>
      <Lecture requete={requete} attente={<SqueletteLignes nombre={4} />}>
        {() => (
          <EtatVide
            icone={ProhibitIcon}
            titre={t('echange.ferme.titre')}
            texte={t('echange.ferme.texte')}
            action={<Bouton libelle={t('commun.retour')} variante="secondaire" onPress={revenir} />}
          />
        )}
      </Lecture>
    </EcranParcours>
  );
}

/** Passe de l'achat à la vente, ou l'inverse, en gardant la crypto choisie. */
export const passerA = (operation: 'acheter' | 'vendre', crypto: string) => router.setParams({ operation, crypto });

export function Sens({ actif, symbole }: { actif: 'acheter' | 'vendre'; symbole: string }) {
  const { t } = useTranslation();
  return (
    <Segments
      libelle={t('echange.sens')}
      options={(['acheter', 'vendre'] as const).map((valeur) => ({ valeur, libelle: t(`echanger.${valeur}.titre`) }))}
      valeur={actif}
      surChangement={(operation) => passerA(operation, symbole)}
    />
  );
}

interface PropsPuce {
  /** Ce que la puce permet de choisir, lu par les lecteurs d'écran. */
  libelle: string;
  visuel: ReactNode;
  titre: string;
  detail?: string;
  /** Absent quand il n'y a rien d'autre à choisir. */
  onPress?: () => void;
}

/** Unité d'un montant : la crypto, ou la devise et son opérateur. */
export function PuceUnite({ libelle, visuel, titre, detail, onPress }: PropsPuce) {
  const styles = useStyles();
  const { couleurs } = useTheme();
  const contenu = (
    <>
      {visuel}
      <View style={styles.textesPuce}>
        <Texte variante="label" numberOfLines={1} style={styles.titrePuce}>
          {titre}
        </Texte>
        {detail && (
          <Texte variante="overline" couleur="text2" numberOfLines={1} style={styles.detailPuce}>
            {detail}
          </Texte>
        )}
      </View>
      {onPress && <CaretDownIcon size={16} color={couleurs.text2} weight="bold" />}
    </>
  );
  if (!onPress) return <View style={styles.puce}>{contenu}</View>;
  return (
    <Pression
      accessibilityLabel={[libelle, titre, detail].filter(Boolean).join(', ')}
      onPress={onPress}
      style={styles.puce}
    >
      {contenu}
    </Pression>
  );
}

interface PropsMontant {
  libelle: string;
  unite: ReactNode;
  saisie: string;
  surSaisie: (saisie: string) => void;
  /** À droite du libellé : minimum ou solde. */
  aide?: string;
  enErreur?: boolean;
  /** Sous la saisie, par exemple les parts du solde. */
  children?: ReactNode;
}

const taillePour = (longueur: number) => (longueur > 12 ? 20 : longueur > 8 ? 26 : 32);

export function CarteMontant({ libelle, unite, saisie, surSaisie, aide, enErreur, children }: PropsMontant) {
  const styles = useStyles();
  const { couleurs } = useTheme();
  const [actif, setActif] = useState(false);
  return (
    <Carte style={[styles.carte, actif && styles.carteActive, enErreur && styles.carteErreur]}>
      <View style={styles.entete}>
        <Texte variante="label" couleur="text2">
          {libelle}
        </Texte>
        {aide && (
          <Texte variante="caption" couleur="text2" style={styles.aide}>
            {aide}
          </Texte>
        )}
      </View>
      <View style={styles.ligne}>
        {unite}
        <TextInput
          accessibilityLabel={libelle}
          accessibilityHint={aide}
          value={saisie}
          onChangeText={surSaisie}
          keyboardType="decimal-pad"
          placeholder="0"
          placeholderTextColor={couleurs.text3}
          selectionColor={couleurs.primary}
          maxLength={30}
          onFocus={() => setActif(true)}
          onBlur={() => setActif(false)}
          style={[
            styles.saisie,
            styles.champ,
            { fontSize: taillePour(saisie.length), color: enErreur ? couleurs.danger : couleurs.text },
          ]}
        />
      </View>
      {children}
    </Carte>
  );
}

interface PropsCalcul {
  libelle: string;
  unite: ReactNode;
  valeur?: string;
  /** Âge du cours utilisé. */
  releve?: string;
}

/** Résultat du calcul, présenté comme un montant mais jamais saisi. */
export function CarteCalcul({ libelle, unite, valeur, releve }: PropsCalcul) {
  const styles = useStyles();
  const { couleurs } = useTheme();
  return (
    <Carte style={styles.carte}>
      <View style={styles.entete}>
        <Texte variante="label" couleur="text2">
          {libelle}
        </Texte>
        {releve && (
          <View style={styles.releve}>
            <LightningIcon size={12} color={couleurs.text2} weight="fill" />
            <Texte variante="caption" couleur="text2" style={styles.aide}>
              {releve}
            </Texte>
          </View>
        )}
      </View>
      <View style={styles.ligne}>
        {unite}
        <Texte
          accessibilityLabel={`${libelle}, ${valeur ?? '0'}`}
          accessibilityLiveRegion="polite"
          numberOfLines={1}
          adjustsFontSizeToFit
          couleur={valeur ? 'text' : 'text3'}
          style={[styles.saisie, { fontSize: taillePour(valeur?.length ?? 1), lineHeight: 40 }]}
        >
          {valeur ?? '0'}
        </Texte>
      </View>
    </Carte>
  );
}

interface PropsPaire {
  haut: ReactNode;
  bas: ReactNode;
  erreur?: string;
  inverser: { libelle: string; onPress: () => void; desactive?: boolean };
}

/** Ce qui part au-dessus, ce qui arrive en dessous, et le bouton qui échange les deux. */
export function PaireMontants({ haut, bas, erreur, inverser }: PropsPaire) {
  const styles = useStyles();
  const { couleurs } = useTheme();
  return (
    <View>
      {haut}
      <Pression
        accessibilityLabel={inverser.libelle}
        accessibilityState={{ disabled: Boolean(inverser.desactive) }}
        disabled={inverser.desactive}
        hitSlop={4}
        onPress={inverser.onPress}
        style={styles.inverser}
      >
        <ArrowsDownUpIcon size={18} color={couleurs.text} weight="bold" />
      </Pression>
      {erreur && (
        <View style={styles.erreur}>
          <Bandeau ton="erreur" texte={erreur} />
        </View>
      )}
      {bas}
    </View>
  );
}

export interface LigneRecap {
  libelle: string;
  /** Absente pendant le calcul. */
  valeur: string | undefined;
  fort?: boolean;
}

export function Recapitulatif({ lignes }: { lignes: LigneRecap[] }) {
  return (
    <Carte style={{ paddingVertical: space[0] }}>
      {lignes.map(({ libelle, valeur = '…', fort }, i) => (
        <LigneDetail key={libelle} libelle={libelle} valeur={valeur} fort={fort} derniere={i === lignes.length - 1} />
      ))}
    </Carte>
  );
}

/** Montant principal d'une confirmation. */
export function GrandMontant({ libelle, montant, note }: { libelle: string; montant?: string; note?: string }) {
  const [nombre, unite] = (montant ?? '…').split('\u00a0');
  return (
    <View accessible style={{ alignItems: 'center', gap: space[0], paddingVertical: space[2] }}>
      <Texte variante="bodySmall" couleur="text2">
        {libelle}
      </Texte>
      <Texte variante="display" centre adjustsFontSizeToFit numberOfLines={1}>
        {nombre}
        {unite && <Texte variante="h2">{` ${unite}`}</Texte>}
      </Texte>
      {note && (
        <Texte variante="caption" couleur="text2" centre>
          {note}
        </Texte>
      )}
    </View>
  );
}

const useStyles = creerStyles(({ couleurs, relief }) => ({
  carte: { gap: space[2], borderWidth: 1.5, borderColor: couleurs.surface },
  carteActive: { borderColor: couleurs.primary },
  carteErreur: { borderColor: couleurs.danger },
  entete: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space[2] },
  aide: { flexShrink: 1, textAlign: 'right', fontFamily: 'Figtree_400Regular' },
  releve: { flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 4 },
  ligne: { flexDirection: 'row', alignItems: 'center', gap: space[2] },
  saisie: {
    flex: 1,
    // Sans largeur minimale nulle, un champ garde sa largeur naturelle et déborde de la carte.
    minWidth: 0,
    padding: 0,
    textAlign: 'right',
    fontFamily: typography.display.fontFamily,
    fontVariant: ['tabular-nums'],
  },
  champ: { minHeight: 48, textAlignVertical: 'center' },
  puce: {
    maxWidth: '62%',
    minHeight: 48,
    paddingLeft: space[1],
    paddingRight: space[2],
    borderRadius: radius.full,
    backgroundColor: couleurs.surface2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[1],
  },
  textesPuce: { flexShrink: 1 },
  titrePuce: { fontFamily: 'Figtree_700Bold' },
  detailPuce: { letterSpacing: 0, textTransform: 'none', fontFamily: 'Figtree_500Medium' },
  inverser: {
    zIndex: 1,
    width: 40,
    height: 40,
    marginVertical: -16,
    alignSelf: 'center',
    borderRadius: radius.md,
    backgroundColor: couleurs.surface,
    alignItems: 'center',
    justifyContent: 'center',
    ...relief,
  },
  erreur: { marginTop: 24, marginBottom: space[1] },
}));
