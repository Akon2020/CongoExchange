import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, View } from 'react-native';
import { ErreurChargement, SqueletteLignes } from '@/components/metier/Chargement';
import { Section } from '@/components/metier/Section';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton } from '@/components/ui/Bouton';
import { LigneListe, PastilleIcone } from '@/components/ui/Carte';
import { Dialogue } from '@/components/ui/Dialogue';
import { Etiquette } from '@/components/ui/Etiquette';
import { LienTexte } from '@/components/ui/LienTexte';
import { DesktopIcon, DeviceMobileIcon, SignOutIcon } from '@/components/ui/icones';
import { useMessageErreur } from '@/hooks/useErreurs';
import { space, useTheme } from '@/theme';
import { formaterAnciennete } from '@/utils/format';
import { CLE_SESSIONS, servicesSecurite, useSessionsCompte, type SessionCompte } from './services';

const estMobile = ({ plateforme }: SessionCompte) => plateforme === 'android' || plateforme === 'ios';

export function AppareilsConnectes() {
  const { t } = useTranslation();
  const { couleurs } = useTheme();
  const messageErreur = useMessageErreur();
  const requetes = useQueryClient();
  const sessions = useSessionsCompte();
  const [confirmation, setConfirmation] = useState(false);

  const retrait = useMutation({
    // Sans identifiant, tous les autres appareils sont retirés.
    mutationFn: (idSession: string | null) =>
      idSession ? servicesSecurite.retirerAppareil(idSession) : servicesSecurite.retirerAutresAppareils(),
    onSettled: () => {
      setConfirmation(false);
      return requetes.invalidateQueries({ queryKey: CLE_SESSIONS });
    },
  });

  if (sessions.isPending) return <SqueletteLignes nombre={2} />;
  if (!sessions.data) return <ErreurChargement erreur={sessions.error} surNouvelEssai={sessions.refetch} />;

  const detail = (session: SessionCompte) => {
    const activite = session.estCourante
      ? t('securite.appareils.courant')
      : formaterAnciennete(new Date(session.dateDerniereActivite), t);
    return session.ville ? `${session.ville} · ${activite}` : activite;
  };

  return (
    <View style={{ gap: space[3] }}>
      {retrait.error && <Bandeau ton="erreur" texte={messageErreur(retrait.error)} />}
      <Section titre={t('securite.appareils.titre')}>
        {sessions.data.map((session, i) => (
          <LigneListe
            key={session.idSession}
            derniere={i === sessions.data.length - 1}
            visuel={<PastilleIcone icone={estMobile(session) ? DeviceMobileIcon : DesktopIcon} />}
            titre={session.nomAppareil}
            detail={detail(session)}
            fin={
              session.estCourante ? (
                <Etiquette ton="success" libelle={t('securite.appareils.actif')} />
              ) : retrait.isPending && retrait.variables === session.idSession ? (
                <ActivityIndicator color={couleurs.danger} />
              ) : (
                <LienTexte
                  libelle={t('securite.appareils.retirer')}
                  nom={t('securite.appareils.retirerNom', { appareil: session.nomAppareil })}
                  couleur="danger"
                  desactive={retrait.isPending}
                  onPress={() => retrait.mutate(session.idSession)}
                />
              )
            }
          />
        ))}
      </Section>
      {sessions.data.length > 1 && (
        <Bouton
          libelle={t('securite.appareils.toutRetirer')}
          variante="contour"
          onPress={() => setConfirmation(true)}
        />
      )}
      <Dialogue
        ouvert={confirmation}
        surFermeture={() => setConfirmation(false)}
        icone={SignOutIcon}
        ton="danger"
        titre={t('securite.appareils.titreRetirer')}
        texte={t('securite.appareils.texteRetirer')}
      >
        <Bouton
          libelle={t('securite.appareils.toutRetirer')}
          variante="danger"
          chargement={retrait.isPending}
          onPress={() => retrait.mutate(null)}
        />
        <Bouton libelle={t('commun.annuler')} onPress={() => setConfirmation(false)} />
      </Dialogue>
    </View>
  );
}
