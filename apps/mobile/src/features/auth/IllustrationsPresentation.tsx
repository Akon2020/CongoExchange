import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View, type ViewStyle } from 'react-native';
import { Carte } from '@/components/ui/Carte';
import { SuiviEtapes } from '@/components/ui/Etats';
import { LogoCrypto } from '@/components/ui/LogoCrypto';
import { Texte } from '@/components/ui/Texte';
import { ArrowsLeftRightIcon, CurrencyBtcIcon, GiftIcon } from '@/components/ui/icones';
import { creerStyles, elevation, radius, space, useTheme } from '@/theme';

const DISQUE = 264;

interface PropsBulle {
  taille: number;
  couleur: string;
  position: ViewStyle;
  children: ReactNode;
}

function Bulle({ taille, couleur, position, children }: PropsBulle) {
  const styles = useStyles();
  return (
    <View style={[styles.bulle, { width: taille, height: taille, backgroundColor: couleur }, position]}>
      {typeof children === 'string' ? (
        <Texte allowFontScaling={false} style={[styles.lettre, { fontSize: taille * 0.34, lineHeight: taille * 0.5 }]}>
          {children}
        </Texte>
      ) : (
        children
      )}
    </View>
  );
}

/** Les illustrations n'ajoutent rien au texte de la page : les lecteurs d'écran les ignorent. */
function Cadre({ children }: { children: ReactNode }) {
  const styles = useStyles();
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.cadre}>
      {children}
    </View>
  );
}

function Achat() {
  const styles = useStyles();
  const { couleurs } = useTheme();
  return (
    <Cadre>
      <View style={styles.disque}>
        <View style={styles.orbite} />
        <Bulle taille={58} couleur="#E30613" position={{ left: 25, top: 51 }}>
          A
        </Bulle>
        <Bulle taille={50} couleur="#3FA535" position={{ left: 4, top: 143 }}>
          M
        </Bulle>
        <Bulle taille={44} couleur="#FF7900" position={{ left: 51, top: 218 }}>
          O
        </Bulle>
        <Bulle taille={50} couleur="#F7931A" position={{ left: 175, top: 198 }}>
          <CurrencyBtcIcon size={30} color="#FFFFFF" weight="bold" />
        </Bulle>
        <View style={{ position: 'absolute', left: 146, top: 78 }}>
          <LogoCrypto symbole="USDT" taille={98} />
        </View>
        <View style={[styles.boutonEchange, elevation.level2]}>
          <ArrowsLeftRightIcon size={26} color={couleurs.onPrimary} weight="bold" />
        </View>
      </View>
    </Cadre>
  );
}

function Suivi() {
  const styles = useStyles();
  const { t } = useTranslation();
  return (
    <Cadre>
      <Carte style={styles.carte}>
        <View style={styles.enteteCarte}>
          <LogoCrypto symbole="USDT" taille={38} />
          <View>
            <Texte variante="subtitle">{t('presentation.exemple.titre')}</Texte>
            <Texte variante="caption" couleur="text3">
              Airtel Money
            </Texte>
          </View>
        </View>
        <SuiviEtapes
          etapes={[
            { titre: t('presentation.exemple.cree'), detail: '09:10', etat: 'faite' },
            { titre: t('presentation.exemple.declare'), detail: '09:12', etat: 'faite' },
            { titre: t('presentation.exemple.verification'), detail: t('presentation.exemple.delai'), etat: 'enCours' },
            { titre: t('presentation.exemple.envoyes'), etat: 'aVenir' },
          ]}
        />
      </Carte>
    </Cadre>
  );
}

function Parrainage() {
  const styles = useStyles();
  const { couleurs } = useTheme();
  return (
    <Cadre>
      <View style={styles.disque}>
        <Bulle taille={58} couleur="#1E6FD9" position={{ left: 10, top: 41 }}>
          AM
        </Bulle>
        <Bulle taille={48} couleur="#C8102E" position={{ left: 200, top: 29 }}>
          JK
        </Bulle>
        <Bulle taille={52} couleur="#0FA05A" position={{ left: 35, top: 194 }}>
          ES
        </Bulle>
        <Bulle taille={46} couleur="#7B2D8E" position={{ left: 186, top: 186 }}>
          PB
        </Bulle>
        <View style={[styles.cadeau, elevation.level2]}>
          <GiftIcon size={52} color={couleurs.onPrimary} weight="fill" />
        </View>
      </View>
    </Cadre>
  );
}

export const ILLUSTRATIONS = { acheter: Achat, suivre: Suivi, inviter: Parrainage };

const useStyles = creerStyles(({ couleurs }) => ({
  cadre: { minHeight: 300, alignItems: 'center', justifyContent: 'center' },
  disque: { width: DISQUE, height: DISQUE, borderRadius: radius.full, backgroundColor: couleurs.primarySoft },
  orbite: {
    position: 'absolute',
    top: 41,
    left: 41,
    width: 182,
    height: 182,
    borderRadius: radius.full,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: couleurs.border,
  },
  bulle: { position: 'absolute', borderRadius: radius.full, alignItems: 'center', justifyContent: 'center' },
  lettre: { fontFamily: 'Figtree_800ExtraBold', color: '#FFFFFF' },
  boutonEchange: {
    position: 'absolute',
    left: 110,
    top: 120,
    width: 54,
    height: 54,
    borderRadius: 16,
    backgroundColor: couleurs.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cadeau: {
    position: 'absolute',
    left: 81,
    top: 81,
    width: 102,
    height: 102,
    borderRadius: radius.xl,
    backgroundColor: couleurs.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  carte: { width: 306, padding: space[4], ...elevation.level2 },
  enteteCarte: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    paddingBottom: space[3],
    marginBottom: space[3],
    borderBottomWidth: 1,
    borderBottomColor: couleurs.divider,
  },
}));
