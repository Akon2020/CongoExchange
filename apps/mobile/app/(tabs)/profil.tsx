import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { ErreurChargement } from '@/components/metier/Chargement';
import { EcranOnglet } from '@/components/metier/Ecran';
import { Section } from '@/components/metier/Section';
import { Bouton } from '@/components/ui/Bouton';
import { LigneListe, PastilleIcone } from '@/components/ui/Carte';
import { Dialogue } from '@/components/ui/Dialogue';
import { Squelette } from '@/components/ui/Etats';
import { Etiquette } from '@/components/ui/Etiquette';
import { Pression } from '@/components/ui/Pression';
import { Texte } from '@/components/ui/Texte';
import {
  DeviceMobileIcon,
  IdentificationCardIcon,
  LockSimpleIcon,
  ShieldCheckIcon,
  SignOutIcon,
  SunIcon,
  UserIcon,
  WarningCircleIcon,
} from '@/components/ui/icones';
import { useCompte } from '@/features/compte/useCompte';
import { useIdentite } from '@/features/identite/requetes';
import { usePreferences } from '@/services/preferences';
import { seDeconnecter } from '@/services/verrouillage';
import { brand, creerStyles, radius, space } from '@/theme';
import { initiales } from '@/utils/format';

export default function EcranProfil() {
  const { t } = useTranslation();
  const { theme, langue } = usePreferences();
  const compte = useCompte();
  const [deconnexion, setDeconnexion] = useState(false);
  const nonVerifie = compte.data?.niveauVerification === 0;
  // Sans réponse, l'invitation reste affichée : l'écran suivant dira où en est la demande.
  const enCours = useIdentite(nonVerifie).data?.etat === 'enAttente';

  return (
    <EcranOnglet titre={t('navigation.profil')}>
      <EnTeteCompte compte={compte} enCours={enCours} />
      {nonVerifie && !enCours && <InvitationIdentite />}
      <Section titre={t('profil.compte')}>
        <LigneListe
          visuel={<PastilleIcone icone={UserIcon} />}
          titre={t('profil.informations.titre')}
          onPress={() => router.push('/profil/informations')}
        />
        <LigneListe
          visuel={<PastilleIcone icone={LockSimpleIcon} />}
          titre={t('securite.titre')}
          onPress={() => router.push('/profil/securite')}
        />
        <LigneListe
          visuel={<PastilleIcone icone={DeviceMobileIcon} />}
          titre={t('mobileMoney.titre')}
          onPress={() => router.push('/profil/mobile-money')}
        />
        <LigneListe
          derniere
          visuel={<PastilleIcone icone={IdentificationCardIcon} />}
          titre={t('profil.identite.titre')}
          fin={
            nonVerifie && (
              <Texte variante="label" couleur={enCours ? 'info' : 'warning'}>
                {t(enCours ? 'profil.identite.enCours' : 'profil.identite.aFaire')}
              </Texte>
            )
          }
          onPress={() => router.push('/profil/identite')}
        />
      </Section>
      <Section titre={t('profil.preferences')}>
        <LigneListe
          derniere
          visuel={<PastilleIcone icone={SunIcon} />}
          titre={t('profil.apparence.titre')}
          fin={
            <Texte variante="label" couleur="text3">
              {`${t(`profil.apparence.${theme}`)} · ${langue.toUpperCase()}`}
            </Texte>
          }
          onPress={() => router.push('/profil/apparence')}
        />
      </Section>
      <Bouton
        libelle={t('profil.deconnexion.action')}
        variante="danger"
        onPress={() => setDeconnexion(true)}
      />
      <Dialogue
        ouvert={deconnexion}
        surFermeture={() => setDeconnexion(false)}
        icone={SignOutIcon}
        ton="danger"
        titre={t('profil.deconnexion.titre')}
        texte={t('profil.deconnexion.texte')}
      >
        <Bouton
          libelle={t('profil.deconnexion.action')}
          variante="danger"
          onPress={() => void seDeconnecter()}
        />
        <Bouton libelle={t('commun.annuler')} onPress={() => setDeconnexion(false)} />
      </Dialogue>
    </EcranOnglet>
  );
}

function EnTeteCompte({ compte, enCours }: { compte: ReturnType<typeof useCompte>; enCours: boolean }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { data, error, refetch } = compte;
  if (!data && error) return <ErreurChargement erreur={error} surNouvelEssai={refetch} />;
  if (!data) {
    return (
      <View accessible accessibilityLabel={t('commun.chargement')} style={styles.entete}>
        <Squelette largeur={66} hauteur={66} />
        <View style={styles.identite}>
          <Squelette largeur="70%" hauteur={16} />
          <Squelette largeur="50%" hauteur={12} />
        </View>
      </View>
    );
  }
  const verifie = data.niveauVerification > 0;
  const [ton, icone, etat] = verifie
    ? (['success', ShieldCheckIcon, 'verifie'] as const)
    : enCours
      ? (['info', ShieldCheckIcon, 'enVerification'] as const)
      : (['warning', WarningCircleIcon, 'nonVerifie'] as const);
  return (
    <View style={styles.entete}>
      <View style={styles.avatar} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Texte variante="h2" couleur="onPrimary" allowFontScaling={false}>
          {initiales(data.prenom, data.nom)}
        </Texte>
      </View>
      <View style={styles.identite}>
        <Texte variante="h3">{`${data.prenom} ${data.nom}`}</Texte>
        <Texte variante="bodySmall" couleur="text2">
          {data.emailMasque}
        </Texte>
        <Etiquette ton={ton} icone={icone} libelle={t(`profil.${etat}`)} />
      </View>
    </View>
  );
}

function InvitationIdentite() {
  const styles = useStyles();
  const { t } = useTranslation();
  return (
    <View style={styles.invitation}>
      <ShieldCheckIcon size={26} color={brand.yellowKivu} weight="fill" />
      <View style={styles.texteInvitation}>
        <Texte variante="subtitle" couleur="onBrand" style={{ fontSize: 15 }}>
          {t('profil.identite.invitation')}
        </Texte>
        <Texte variante="caption" couleur="onBrand" style={styles.avantage}>
          {t('profil.identite.avantage')}
        </Texte>
      </View>
      <Pression
        accessibilityLabel={t('profil.identite.invitation')}
        hitSlop={8}
        onPress={() => router.push('/profil/identite')}
        style={styles.boutonVerifier}
      >
        <Texte variante="label" couleur="onPrimary">
          {t('profil.identite.verifier')}
        </Texte>
      </Pression>
    </View>
  );
}

const useStyles = creerStyles(({ couleurs }) => ({
  entete: { flexDirection: 'row', alignItems: 'center', gap: space[3] },
  avatar: {
    width: 66,
    height: 66,
    borderRadius: radius.full,
    backgroundColor: couleurs.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  identite: { flex: 1, gap: space[0] },
  invitation: {
    padding: space[3],
    borderRadius: radius.lg,
    backgroundColor: couleurs.brand,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
  },
  texteInvitation: { flex: 1 },
  avantage: { opacity: 0.75 },
  boutonVerifier: {
    minHeight: 34,
    paddingHorizontal: 14,
    borderRadius: radius.full,
    backgroundColor: couleurs.primary,
    justifyContent: 'center',
  },
}));
