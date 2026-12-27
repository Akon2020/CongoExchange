import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Trans, useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { z } from 'zod';
import { TitrePage } from '@/components/metier/TitrePage';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton } from '@/components/ui/Bouton';
import { Feuille } from '@/components/ui/Feuille';
import { LienTexte } from '@/components/ui/LienTexte';
import { SaisieCode } from '@/components/ui/SaisieCode';
import { Texte } from '@/components/ui/Texte';
import { EnvelopeSimpleIcon } from '@/components/ui/icones';
import { useCompteARebours } from '@/hooks/useCompteARebours';
import { useMessageErreur } from '@/hooks/useErreurs';
import { api, lire } from '@/services/api/client';
import { space } from '@/theme';
import { formaterDuree } from '@/utils/format';
import { ChampControle } from '../ChampControle';
import { champEmail } from './schemas';
import type { EtapeAttendue } from './types';

interface PropsCode {
  titre: string;
  texte: 'authentification.verification.texteEmail' | 'authentification.verification.texteConnexion' | 'authentification.oubli.texteCode';
  destination: string;
  secondesAvantRenvoi: number;
  /** Valide le code, ou lève une erreur. */
  surCode: (code: string) => Promise<unknown>;
  /** Demande un nouveau code et renvoie le délai avant le suivant. */
  surRenvoi: () => Promise<number>;
}

/** Saisie d'un code reçu par email. */
export function FormulaireCode({ titre, texte, destination, secondesAvantRenvoi, surCode, surRenvoi }: PropsCode) {
  const { t } = useTranslation();
  const messageErreur = useMessageErreur();
  const [code, setCode] = useState('');
  const [erreur, setErreur] = useState<string>();
  const [envoi, setEnvoi] = useState(false);
  const { restant, relancer } = useCompteARebours(secondesAvantRenvoi);

  const verifier = async () => {
    setEnvoi(true);
    setErreur(undefined);
    try {
      await surCode(code);
    } catch (e) {
      setCode('');
      setErreur(messageErreur(e));
    }
    setEnvoi(false);
  };
  const renvoyer = async () => {
    setErreur(undefined);
    try {
      relancer(await surRenvoi());
      setCode('');
    } catch (e) {
      setErreur(messageErreur(e));
    }
  };

  return (
    <>
      <TitrePage
        titre={titre}
        texte={
          <Trans
            i18nKey={texte}
            values={{ destination }}
            components={{ fort: <Texte variante="subtitle" style={{ fontSize: 15 }} /> }}
          />
        }
      />
      {erreur && <Bandeau ton="erreur" texte={erreur} />}
      <SaisieCode
        libelle={t('authentification.verification.code')}
        valeur={code}
        surChangement={setCode}
        erreur={erreur !== undefined && code === ''}
        desactive={envoi}
      />
      <View style={{ alignItems: 'center', paddingVertical: space[1] }}>
        <LienTexte
          libelle={
            restant > 0
              ? t('authentification.verification.renvoyerDans', { temps: formaterDuree(restant) })
              : t('authentification.verification.renvoyer')
          }
          desactive={restant > 0}
          onPress={() => void renvoyer()}
        />
      </View>
      <Bouton
        libelle={t('authentification.verification.verifier')}
        chargement={envoi}
        disabled={code.length < 6}
        onPress={() => void verifier()}
      />
    </>
  );
}

interface PropsEtape {
  etape: EtapeAttendue;
  /** L'API remplace l'étape à chaque nouveau code. */
  surNouvelleEtape: (etape: EtapeAttendue) => void;
  surCode: (code: string) => Promise<unknown>;
}

/** Code envoyé à l'inscription, ou à la connexion depuis un nouvel appareil. */
export function EtapeCodeEmail({ etape, surNouvelleEtape, surCode }: PropsEtape) {
  const { t } = useTranslation();
  const [modification, setModification] = useState(false);
  const estInscription = etape.etape === 'verificationEmail';
  const nom = estInscription ? 'Email' : 'Connexion';

  return (
    <>
      <FormulaireCode
        // Une nouvelle adresse repart d'une saisie vide et d'un nouveau délai.
        key={etape.destination}
        titre={t(`authentification.verification.titre${nom}`)}
        texte={`authentification.verification.texte${nom}`}
        destination={etape.destination ?? ''}
        secondesAvantRenvoi={etape.secondesAvantRenvoi ?? 0}
        surCode={surCode}
        surRenvoi={async () => {
          const suivante = await lire(api.POST('/v1/auth/renvoi-code', { body: { jetonEtape: etape.jetonEtape } }));
          surNouvelleEtape(suivante);
          return suivante.secondesAvantRenvoi ?? 0;
        }}
      />
      {estInscription && (
        <View style={{ alignItems: 'center' }}>
          <LienTexte libelle={t('authentification.verification.modifierEmail')} onPress={() => setModification(true)} />
        </View>
      )}
      <Feuille
        ouverte={modification}
        surFermeture={() => setModification(false)}
        titre={t('authentification.verification.modifierEmail')}
        hauteur="70%"
      >
        <ModificationEmail
          jetonEtape={etape.jetonEtape}
          surEnvoi={(suivante) => {
            setModification(false);
            surNouvelleEtape(suivante);
          }}
        />
      </Feuille>
    </>
  );
}

const schemaEmail = z.object({ email: champEmail });

function ModificationEmail(props: { jetonEtape: string; surEnvoi: (etape: EtapeAttendue) => void }) {
  const { t } = useTranslation();
  const messageErreur = useMessageErreur();
  const [erreur, setErreur] = useState<string>();
  const {
    control,
    handleSubmit,
    formState: { isSubmitting },
  } = useForm({ resolver: zodResolver(schemaEmail), defaultValues: { email: '' } });

  const envoyer = handleSubmit(async ({ email }) => {
    setErreur(undefined);
    try {
      const body = { jetonEtape: props.jetonEtape, email };
      props.surEnvoi(await lire(api.PATCH('/v1/auth/inscription/email', { body })));
    } catch (e) {
      setErreur(messageErreur(e));
    }
  });

  return (
    <View style={{ gap: space[3] }}>
      <ChampControle
        control={control}
        name="email"
        libelle={t('authentification.verification.nouvelEmail')}
        icone={EnvelopeSimpleIcon}
        placeholder={t('authentification.emailExemple')}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        erreur={erreur}
      />
      <Bouton
        libelle={t('authentification.verification.envoyerCode')}
        chargement={isSubmitting}
        onPress={() => void envoyer()}
      />
    </View>
  );
}
