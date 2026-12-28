import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { ActionsRapides } from '@/components/metier/ActionsRapides';
import { Texte } from '@/components/ui/Texte';
import { usePreferences } from '@/services/preferences';
import { useEnLigne } from '@/services/reseau';
import { brand, creerStyles, darkColors, elevation, radius, space } from '@/theme';
import { formaterHeure } from '@/utils/format';
import { avecSigne } from '@/utils/montants';
import { ChoixDevise } from './ChoixDevise';
import { useEcrireDevise, useVoile, type Portefeuille } from './requetes';
import { BoutonMasquer, useEquivalent, ValeurTotale } from './ValeurTotale';

interface PropsCarteSolde {
  portefeuille: Portefeuille;
  /** Moment de la lecture, rappelé hors connexion. */
  dateLecture: number;
}

/** Solde estimé sur fond de marque, dans les deux thèmes. */
export function CarteSolde({ portefeuille, dateLecture }: PropsCarteSolde) {
  const styles = useStyles();
  const { t } = useTranslation();
  const equivalent = useEquivalent(portefeuille);
  return (
    <View style={styles.ombre}>
      <View style={styles.carte}>
        <Fond />
        <View style={styles.haut}>
          <BoutonMasquer libelle={t('portefeuille.soldeEstime')} surNuit />
          <ChoixDevise codeDevise={portefeuille.codeDevise} surNuit />
        </View>
        <ValeurTotale portefeuille={portefeuille} surNuit />
        <View style={styles.details}>
          {equivalent && (
            <Texte variante="bodySmall" style={styles.discret}>
              {equivalent}
            </Texte>
          )}
          <Fraicheur portefeuille={portefeuille} dateLecture={dateLecture} />
        </View>
        {!portefeuille.estComplete && (
          <Texte variante="caption" style={styles.discret}>
            {t('portefeuille.incomplet')}
          </Texte>
        )}
        <View style={styles.actions}>
          <ActionsRapides surNuit cles={['deposer', 'retirer', 'acheter', 'vendre']} />
        </View>
      </View>
    </View>
  );
}

/** Variation sur 24 heures, ou heure de la dernière lecture quand l'appareil est hors connexion. */
function Fraicheur({ portefeuille: { variation24h, codeDevise }, dateLecture }: PropsCarteSolde) {
  const styles = useStyles();
  const { t } = useTranslation();
  const langue = usePreferences((etat) => etat.langue);
  const enLigne = useEnLigne();
  const ecrire = useEcrireDevise();
  const voiler = useVoile();
  if (!enLigne) {
    return (
      <Texte variante="bodySmall" style={{ color: darkColors.warning }}>
        {t('portefeuille.misAJour', { heure: formaterHeure(new Date(dateLecture), langue) })}
      </Texte>
    );
  }
  const couleur = variation24h.startsWith('-') ? darkColors.danger : darkColors.success;
  return (
    <Texte variante="bodySmall" style={variation24h === '0' ? styles.discret : { color: couleur }}>
      {t('portefeuille.variation', { montant: voiler(avecSigne(ecrire(variation24h, codeDevise).complet)) })}
    </Texte>
  );
}

/** Dégradé et vagues de la marque. */
function Fond() {
  const [debut, milieu, fin] = brand.heroGradient;
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={StyleSheet.absoluteFill}
    >
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="fondSolde" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={debut} />
            <Stop offset="0.55" stopColor={milieu} />
            <Stop offset="1" stopColor={fin} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#fondSolde)" />
      </Svg>
      <Svg
        viewBox="0 0 300 100"
        preserveAspectRatio="none"
        width="65%"
        height={56}
        opacity={0.6}
        style={{ position: 'absolute', right: 0, bottom: 0 }}
      >
        <Path d="M0 100C90 50 180 80 300 4" stroke={brand.waveYellow} strokeWidth={2} fill="none" />
        <Path d="M30 104C120 58 210 88 300 26" stroke={brand.waveRed} strokeWidth={2} fill="none" />
        <Path d="M60 108C150 66 230 96 300 48" stroke={brand.waveBlue} strokeWidth={2} fill="none" />
      </Svg>
    </View>
  );
}

const useStyles = creerStyles(({ sombre, couleurs }) => ({
  ombre: { borderRadius: radius.xl, backgroundColor: brand.nightCongo, ...(sombre ? {} : elevation.level3) },
  carte: {
    padding: space[4],
    borderRadius: radius.xl,
    overflow: 'hidden',
    ...(sombre && { borderWidth: 1, borderColor: couleurs.border }),
  },
  haut: { marginBottom: space[1], flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  details: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space[2] },
  discret: { color: 'rgba(255,255,255,0.75)' },
  actions: { marginTop: space[4] },
}));
