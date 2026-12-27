import { useQueryClient } from '@tanstack/react-query';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ErreurChargement, SqueletteLignes } from '@/components/metier/Chargement';
import { EcranEmpile } from '@/components/metier/Ecran';
import { TitrePage } from '@/components/metier/TitrePage';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton } from '@/components/ui/Bouton';
import { Carte } from '@/components/ui/Carte';
import { Progression } from '@/components/ui/Etats';
import { SaisieCode } from '@/components/ui/SaisieCode';
import { Texte } from '@/components/ui/Texte';
import { BoutonCopier } from '@/features/securite/BoutonCopier';
import { CodesSecours } from '@/features/securite/CodesSecours';
import { FormulaireConfirmation } from '@/features/securite/FormulaireConfirmation';
import { CLE_SECURITE, servicesSecurite, useSecurite, type PreparationTotp } from '@/features/securite/services';
import { useMessageErreur } from '@/hooks/useErreurs';
import { useRetourMateriel } from '@/hooks/useRetourMateriel';
import { space } from '@/theme';

const ETAPES = ['confirmation', 'liaison', 'codes'] as const;

const terminer = (succes: 'activee' | 'desactivee') =>
  router.dismissTo({ pathname: '/profil/securite', params: { succes } });

/** Active l'application d'authentification, ou la désactive si elle l'est déjà. */
export default function EcranApplication() {
  const { t } = useTranslation();
  const requetes = useQueryClient();
  const securite = useSecurite();
  const [preparation, setPreparation] = useState<PreparationTotp | null>(null);
  const [codes, setCodes] = useState<string[] | null>(null);
  useRetourMateriel(codes ? () => undefined : undefined);

  if (codes) {
    return (
      <EcranEmpile titre={t('securite.application.titre')} surRetour={null}>
        <Etape nom="codes" />
        <CodesSecours codes={codes} surFin={() => terminer('activee')} />
      </EcranEmpile>
    );
  }
  if (preparation) {
    return (
      <EcranEmpile titre={t('securite.application.titre')}>
        <Etape nom="liaison" />
        <Liaison
          preparation={preparation}
          surCodes={(codesSecours) => {
            setCodes(codesSecours);
            void requetes.invalidateQueries({ queryKey: CLE_SECURITE });
          }}
        />
      </EcranEmpile>
    );
  }
  if (!securite.data) {
    return (
      <EcranEmpile titre={t('securite.application.titre')}>
        {securite.error ? (
          <ErreurChargement erreur={securite.error} surNouvelEssai={securite.refetch} />
        ) : (
          <SqueletteLignes nombre={2} />
        )}
      </EcranEmpile>
    );
  }
  if (securite.data.dateActivationTotp) {
    return (
      <FormulaireConfirmation
        titre={t('securite.application.titre')}
        avecCode
        danger
        libelleEnvoi={t('securite.application.desactiver')}
        surConfirmation={async (confirmation) => {
          await servicesSecurite.desactiverTotp(confirmation);
          void requetes.invalidateQueries({ queryKey: CLE_SECURITE });
          terminer('desactivee');
        }}
      >
        <Bandeau ton="attention" texte={t('securite.application.texteDesactiver')} />
      </FormulaireConfirmation>
    );
  }
  return (
    <FormulaireConfirmation
      titre={t('securite.application.titre')}
      avecCode={false}
      libelleEnvoi={t('commun.continuer')}
      surConfirmation={async (confirmation) => setPreparation(await servicesSecurite.preparerTotp(confirmation))}
    >
      <Etape nom="confirmation" />
      <Texte couleur="text2">{t('securite.application.confirmez')}</Texte>
    </FormulaireConfirmation>
  );
}

function Etape({ nom }: { nom: (typeof ETAPES)[number] }) {
  const { t } = useTranslation();
  const etape = ETAPES.indexOf(nom) + 1;
  return (
    <Progression
      etape={etape}
      total={ETAPES.length}
      libelle={t('authentification.inscription.etape', { etape, total: ETAPES.length })}
      nomEtape={t(`securite.application.etapes.${nom}`)}
    />
  );
}

interface PropsLiaison {
  preparation: PreparationTotp;
  surCodes: (codes: string[]) => void;
}

/** Sur le téléphone même, un QR code ne peut pas être scanné : l'application s'ouvre par un lien. */
function Liaison({ preparation, surCodes }: PropsLiaison) {
  const { t } = useTranslation();
  const messageErreur = useMessageErreur();
  const [code, setCode] = useState('');
  const [erreur, setErreur] = useState<string>();
  const [absente, setAbsente] = useState(false);
  const [envoi, setEnvoi] = useState(false);

  const activer = async () => {
    setEnvoi(true);
    setErreur(undefined);
    try {
      const body = { jetonActivation: preparation.jetonActivation, code };
      surCodes((await servicesSecurite.activerTotp(body)).codesSecours);
    } catch (e) {
      setCode('');
      setErreur(messageErreur(e));
      setEnvoi(false);
    }
  };

  return (
    <>
      <TitrePage
        titre={t('securite.application.liaison.titre')}
        texte={t('securite.application.liaison.texte')}
      />
      <Bouton
        libelle={t('securite.application.liaison.ouvrir')}
        variante="secondaire"
        onPress={() => void Linking.openURL(preparation.adresse).then(() => setAbsente(false), () => setAbsente(true))}
      />
      {absente && <Bandeau ton="attention" texte={t('securite.application.liaison.absente')} />}
      <Carte style={{ gap: space[2] }}>
        <Texte variante="label" couleur="text2">
          {t('securite.application.liaison.cle')}
        </Texte>
        <Texte variante="subtitle" selectable>
          {preparation.secret.replace(/(.{4})(?=.)/g, '$1 ')}
        </Texte>
        <BoutonCopier texte={preparation.secret} />
      </Carte>
      <Texte variante="label" couleur="text2">
        {t('securite.application.liaison.saisir')}
      </Texte>
      {erreur && <Bandeau ton="erreur" texte={erreur} />}
      <SaisieCode
        libelle={t('authentification.verification.code')}
        valeur={code}
        surChangement={setCode}
        erreur={erreur !== undefined && code === ''}
        desactive={envoi}
        ouvrirClavier={false}
      />
      <Bouton
        libelle={t('securite.application.liaison.activer')}
        chargement={envoi}
        disabled={code.length < 6}
        onPress={() => void activer()}
      />
    </>
  );
}
