import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { ErreurChargement, SqueletteLignes } from '@/components/metier/Chargement';
import { EcranEmpile } from '@/components/metier/Ecran';
import { Section } from '@/components/metier/Section';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton } from '@/components/ui/Bouton';
import { LigneListe, PastilleIcone } from '@/components/ui/Carte';
import { Interrupteur } from '@/components/ui/Controles';
import { Dialogue } from '@/components/ui/Dialogue';
import { Texte } from '@/components/ui/Texte';
import { KeyIcon, PasswordIcon, ShieldCheckIcon, SignOutIcon } from '@/components/ui/icones';
import { useParametresPublics } from '@/features/configuration/useParametres';
import { AppareilsConnectes } from '@/features/securite/AppareilsConnectes';
import { ReglageBiometrie } from '@/features/securite/ReglageBiometrie';
import { CLE_SECURITE, CLE_SESSIONS, servicesSecurite, useSecurite } from '@/features/securite/services';
import { useMessageErreur } from '@/hooks/useErreurs';
import { creerStyles, size } from '@/theme';
import { formaterAnciennete } from '@/utils/format';

/** Confirmations affichées au retour d'un écran de modification. */
const SUCCES = {
  motDePasse: 'securite.motDePasseModifie',
  activee: 'securite.application.activee',
  desactivee: 'securite.application.desactivee',
  codes: 'securite.codes.regeneres',
} as const;

export default function EcranSecurite() {
  const styles = useStyles();
  const { t } = useTranslation();
  const messageErreur = useMessageErreur();
  const requetes = useQueryClient();
  const { succes } = useLocalSearchParams<{ succes?: string }>();
  const securite = useSecurite();
  const codeRetrait = useParametresPublics().data?.['retraits.codeConfirmation'];
  const [confirmation, setConfirmation] = useState(false);

  const reglage = useMutation({
    mutationFn: servicesSecurite.regler,
    onSuccess: (donnees, { autoriseMultiAppareils }) => {
      requetes.setQueryData(CLE_SECURITE, donnees);
      // L'API déconnecte aussitôt les autres appareils.
      if (autoriseMultiAppareils === false) void requetes.invalidateQueries({ queryKey: CLE_SESSIONS });
    },
    onSettled: () => setConfirmation(false),
  });

  const { data } = securite;
  const etat = data && { ...data, ...(reglage.isPending ? reglage.variables : {}) };
  const message = SUCCES[succes as keyof typeof SUCCES];

  return (
    <EcranEmpile titre={t('securite.titre')}>
      {message && <Bandeau ton="succes" texte={t(message)} />}
      {reglage.error && <Bandeau ton="erreur" texte={messageErreur(reglage.error)} />}
      {securite.isPending && <SqueletteLignes nombre={4} />}
      {!etat && securite.error && (
        <ErreurChargement erreur={securite.error} surNouvelEssai={securite.refetch} />
      )}
      {etat && (
        <>
          <Section titre={t('securite.connexion')}>
            <LigneListe
              visuel={<PastilleIcone icone={PasswordIcon} />}
              titre={t('securite.changerMotDePasse')}
              detail={
                etat.dateModificationMotDePasse
                  ? formaterAnciennete(new Date(etat.dateModificationMotDePasse), t)
                  : undefined
              }
              onPress={() => router.push('/profil/mot-de-passe')}
            />
            <LigneListe
              visuel={<PastilleIcone icone={ShieldCheckIcon} />}
              titre={t('securite.application.titre')}
              detail={t(`securite.application.${etat.dateActivationTotp ? 'active' : 'inactive'}`)}
              onPress={() => router.push('/profil/application')}
            />
            {etat.dateActivationTotp && (
              <LigneListe
                visuel={<PastilleIcone icone={KeyIcon} />}
                titre={t('securite.codes.titre')}
                detail={t('securite.codes.restants', {
                  restants: etat.codesSecoursRestants,
                  total: etat.codesSecoursTotal,
                })}
                onPress={() => router.push('/profil/codes-secours')}
              />
            )}
            <View style={styles.reglage}>
              <ReglageBiometrie />
            </View>
            <View style={styles.dernierReglage}>
              <Interrupteur
                libelle={t('securite.codeAppareil')}
                detail={t('securite.codeAppareilDetail')}
                valeur={etat.exigeCodeNouvelAppareil}
                surChangement={(exigeCodeNouvelAppareil) => reglage.mutate({ exigeCodeNouvelAppareil })}
                desactive={reglage.isPending}
              />
            </View>
          </Section>
          <Section titre={t('securite.confirmation')}>
            {codeRetrait === true && (
              <View style={styles.reglage}>
                <Interrupteur
                  libelle={t('securite.codeRetrait')}
                  detail={t('securite.codeRetraitDetail')}
                  valeur
                  surChangement={() => undefined}
                  desactive
                />
              </View>
            )}
            <View style={styles.dernierReglage}>
              <Interrupteur
                libelle={t('securite.multiAppareils')}
                detail={t('securite.multiAppareilsDetail')}
                valeur={etat.autoriseMultiAppareils}
                surChangement={(autorise) =>
                  autorise ? reglage.mutate({ autoriseMultiAppareils: true }) : setConfirmation(true)
                }
                desactive={reglage.isPending}
              />
            </View>
          </Section>
        </>
      )}
      <AppareilsConnectes />
      <Dialogue
        ouvert={confirmation}
        surFermeture={() => setConfirmation(false)}
        icone={SignOutIcon}
        ton="danger"
        titre={t('securite.multiAppareilsTitre')}
        texte={t('securite.multiAppareilsTexte')}
      >
        <Bouton
          libelle={t('securite.multiAppareilsAction')}
          variante="danger"
          chargement={reglage.isPending}
          onPress={() => reglage.mutate({ autoriseMultiAppareils: false })}
        />
        <Bouton libelle={t('commun.annuler')} onPress={() => setConfirmation(false)} />
      </Dialogue>
      {data && (
        <Texte variante="caption" couleur="text3" centre>
          {t('securite.deconnexionAutomatique', { minutes: data.minutesInactivite })}
        </Texte>
      )}
    </EcranEmpile>
  );
}

const useStyles = creerStyles(({ couleurs }) => ({
  reglage: {
    minHeight: size.listRow,
    justifyContent: 'center',
    borderBottomWidth: 1,
    borderBottomColor: couleurs.divider,
  },
  dernierReglage: { minHeight: size.listRow, justifyContent: 'center' },
}));
