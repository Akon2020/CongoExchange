import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { ouvrirOperation, useOperationsOuvertes } from '@/components/metier/operations';
import { BoutonPilule } from '@/components/ui/Bouton';
import { Carte, PastilleIcone } from '@/components/ui/Carte';
import { Pression } from '@/components/ui/Pression';
import { Texte } from '@/components/ui/Texte';
import { CaretRightIcon, CheckCircleIcon, IdentificationCardIcon, ShoppingCartIcon, type Icone } from '@/components/ui/icones';
import { useParametreTexte } from '@/features/configuration/useParametres';
import { useIdentite } from '@/features/identite/requetes';
import { usePreferences } from '@/services/preferences';
import { creerStyles, radius, size, space, useTheme } from '@/theme';
import { formaterMontant } from '@/utils/montants';

interface Etape {
  titre: string;
  detail?: string;
  icone: Icone;
  faite: boolean;
  onPress?: () => void;
}

/** Premiers pas d'un nouveau client. */
export function BienDemarrer({ niveauVerification }: { niveauVerification: number }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const langue = usePreferences((etat) => etat.langue);
  const minimum = useParametreTexte('limites.achat.minimum');
  const ouvertes = useOperationsOuvertes();
  const enVerification = useIdentite(niveauVerification === 0).data?.etat === 'enAttente';
  const etapes: Etape[] = [
    { titre: t('accueil.demarrer.compte'), icone: CheckCircleIcon, faite: true },
    {
      titre: t('accueil.demarrer.identite'),
      detail: t(enVerification ? 'profil.enVerification' : 'accueil.demarrer.identiteTexte'),
      icone: IdentificationCardIcon,
      faite: niveauVerification > 0,
      onPress: () => router.push('/profil/identite'),
    },
    {
      titre: t('accueil.demarrer.achat'),
      detail:
        minimum &&
        t('accueil.demarrer.achatTexte', {
          montant: formaterMontant(minimum, 'USD', langue, minimum.includes('.') ? 2 : 0),
        }),
      icone: ShoppingCartIcon,
      faite: false,
      onPress: ouvertes ? () => ouvrirOperation('acheter') : undefined,
    },
  ];
  const faites = etapes.filter(({ faite }) => faite).length;
  const suivante = etapes.find(
    ({ faite, onPress, icone }) => !faite && onPress && !(enVerification && icone === IdentificationCardIcon),
  );
  return (
    <Carte>
      <View style={styles.haut}>
        <Texte variante="h3" accessibilityRole="header" style={{ flex: 1 }}>
          {t('accueil.demarrer.titre')}
        </Texte>
        <Texte variante="caption" couleur="text2">
          {t('accueil.demarrer.avancement', { faites, total: etapes.length })}
        </Texte>
      </View>
      <View style={styles.barres} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {etapes.map(({ titre }, i) => (
          <View key={titre} style={[styles.barre, i < faites && styles.barreFaite]} />
        ))}
      </View>
      {etapes.map((etape) => (
        <LigneEtape key={etape.titre} {...etape} suivante={etape === suivante} />
      ))}
    </Carte>
  );
}

function LigneEtape({ titre, detail, icone, faite, onPress, suivante }: Etape & { suivante: boolean }) {
  const styles = useStyles();
  const { couleurs } = useTheme();
  const { t } = useTranslation();
  const sousTitre = faite ? t('accueil.demarrer.termine') : detail;
  const contenu = (
    <>
      <PastilleIcone icone={faite ? CheckCircleIcon : icone} ton={faite ? 'succes' : suivante ? 'marque' : 'neutre'} />
      <View style={{ flex: 1 }}>
        <Texte variante="subtitle" couleur={faite ? 'text3' : 'text'} style={faite && styles.barree}>
          {titre}
        </Texte>
        {sousTitre && (
          <Texte variante="label" couleur="text3" style={{ fontFamily: 'Figtree_400Regular' }}>
            {sousTitre}
          </Texte>
        )}
      </View>
      {suivante && (
        <BoutonPilule
          libelle={t('accueil.demarrer.commencer')}
          accessibilityLabel={`${t('accueil.demarrer.commencer')} : ${titre}`}
          onPress={onPress}
        />
      )}
      {!suivante && onPress && !faite && <CaretRightIcon size={18} color={couleurs.text3} />}
    </>
  );
  if (suivante) return <View style={styles.ligne}>{contenu}</View>;
  if (faite || !onPress) {
    return (
      <View accessible style={styles.ligne}>
        {contenu}
      </View>
    );
  }
  return (
    <Pression accessibilityLabel={[titre, sousTitre].filter(Boolean).join(', ')} onPress={onPress} style={styles.ligne}>
      {contenu}
    </Pression>
  );
}

const useStyles = creerStyles(({ couleurs }) => ({
  haut: { flexDirection: 'row', alignItems: 'center' },
  barres: { marginTop: space[2], marginBottom: space[1], flexDirection: 'row', gap: 6 },
  barre: { flex: 1, height: 4, borderRadius: radius.full, backgroundColor: couleurs.surface3 },
  barreFaite: { backgroundColor: couleurs.primary },
  ligne: { minHeight: size.listRow, flexDirection: 'row', alignItems: 'center', gap: space[2] },
  barree: { textDecorationLine: 'line-through' },
}));
