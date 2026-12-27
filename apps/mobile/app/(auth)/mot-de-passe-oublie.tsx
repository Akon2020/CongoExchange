import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { EcranEmpile } from '@/components/metier/Ecran';
import { EcranEtat } from '@/components/metier/EcranEtat';
import { TitrePage } from '@/components/metier/TitrePage';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton } from '@/components/ui/Bouton';
import { CheckCircleIcon, EnvelopeSimpleIcon } from '@/components/ui/icones';
import { ChampControle } from '@/features/ChampControle';
import { FormulaireCode } from '@/features/auth/EtapeCodeEmail';
import { champEmail } from '@/features/auth/schemas';
import { ChampsNouveauMotDePasse } from '@/features/securite/ChampsNouveauMotDePasse';
import { useNouveauMotDePasse } from '@/features/securite/useNouveauMotDePasse';
import { useMessageErreur } from '@/hooks/useErreurs';
import { useRetourMateriel } from '@/hooks/useRetourMateriel';
import { api, lire } from '@/services/api/client';

type Etape =
  | { nom: 'email' }
  | { nom: 'code'; email: string; destination: string; secondesAvantRenvoi: number }
  | { nom: 'nouveau'; jeton: string }
  | { nom: 'succes' };

const demanderCode = (email: string) => lire(api.POST('/v1/auth/mot-de-passe-oublie', { body: { email } }));

const versConnexion = () => (router.canGoBack() ? router.back() : router.replace('/connexion'));

export default function EcranMotDePasseOublie() {
  const { t } = useTranslation();
  const [etape, setEtape] = useState<Etape>({ nom: 'email' });
  const recommencer = () => setEtape({ nom: 'email' });
  useRetourMateriel(etape.nom === 'code' || etape.nom === 'nouveau' ? recommencer : undefined);

  if (etape.nom === 'code') {
    return (
      <EcranEmpile surRetour={recommencer}>
        <FormulaireCode
          titre={t('authentification.oubli.titreCode')}
          texte="authentification.oubli.texteCode"
          destination={etape.destination}
          secondesAvantRenvoi={etape.secondesAvantRenvoi}
          surCode={async (code) => {
            const body = { email: etape.email, code };
            const { jeton } = await lire(api.POST('/v1/auth/mot-de-passe-oublie/verification', { body }));
            setEtape({ nom: 'nouveau', jeton });
          }}
          surRenvoi={async () => (await demanderCode(etape.email)).secondesAvantRenvoi}
        />
      </EcranEmpile>
    );
  }
  if (etape.nom === 'nouveau') {
    return (
      <FormulaireNouveau
        jeton={etape.jeton}
        surRetour={recommencer}
        surSucces={() => setEtape({ nom: 'succes' })}
      />
    );
  }
  if (etape.nom === 'succes') {
    return (
      <EcranEtat
        icone={CheckCircleIcon}
        ton="succes"
        titre={t('authentification.oubli.titreSucces')}
        texte={t('authentification.oubli.texteSucces')}
      >
        <Bouton libelle={t('authentification.seConnecter')} onPress={() => router.dismissTo('/connexion')} />
      </EcranEtat>
    );
  }
  return (
    <FormulaireEmail
      surEnvoi={async (email) => setEtape({ nom: 'code', email, ...(await demanderCode(email)) })}
    />
  );
}

const schema = z.object({ email: champEmail });

function FormulaireEmail({ surEnvoi }: { surEnvoi: (email: string) => Promise<void> }) {
  const { t } = useTranslation();
  const messageErreur = useMessageErreur();
  const [erreur, setErreur] = useState<string>();
  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: { email: '' } });

  const envoyer = handleSubmit(async ({ email }) => {
    setErreur(undefined);
    try {
      await surEnvoi(email);
    } catch (e) {
      setErreur(messageErreur(e));
    }
  });

  return (
    <EcranEmpile
      surRetour={versConnexion}
      pied={
        <Bouton
          libelle={t('authentification.oubli.recevoirCode')}
          chargement={isSubmitting}
          onPress={() => void envoyer()}
        />
      }
    >
      <TitrePage titre={t('authentification.oubli.titre')} texte={t('authentification.oubli.texte')} />
      {erreur && <Bandeau ton="erreur" texte={erreur} />}
      <ChampControle
        control={control}
        name="email"
        libelle={t('authentification.email')}
        icone={EnvelopeSimpleIcon}
        placeholder={t('authentification.emailExemple')}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        returnKeyType="send"
        onSubmitEditing={() => void envoyer()}
      />
    </EcranEmpile>
  );
}

interface PropsNouveau {
  jeton: string;
  surRetour: () => void;
  surSucces: () => void;
}

function FormulaireNouveau({ jeton, surRetour, surSucces }: PropsNouveau) {
  const { t } = useTranslation();
  const messageErreur = useMessageErreur();
  const [erreur, setErreur] = useState<string>();
  const { control, handleSubmit, isSubmitting, longueurMinimale } = useNouveauMotDePasse();

  const envoyer = handleSubmit(async ({ nouveau }) => {
    setErreur(undefined);
    try {
      await lire(api.POST('/v1/auth/reinitialisation', { body: { jeton, motDePasse: nouveau } }));
      surSucces();
    } catch (e) {
      setErreur(messageErreur(e));
    }
  });

  return (
    <EcranEmpile
      surRetour={surRetour}
      pied={
        <Bouton
          libelle={t('commun.enregistrer')}
          chargement={isSubmitting}
          onPress={() => void envoyer()}
        />
      }
    >
      <TitrePage
        titre={t('authentification.oubli.titreNouveau')}
        texte={t('authentification.oubli.texteNouveau')}
      />
      {erreur && <Bandeau ton="erreur" texte={erreur} />}
      <ChampsNouveauMotDePasse control={control} longueurMinimale={longueurMinimale} />
    </EcranEmpile>
  );
}
