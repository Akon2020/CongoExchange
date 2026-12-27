'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { EnvelopeSimpleIcon } from '@phosphor-icons/react/ssr';
import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Bouton } from '@/components/ui/Bouton';
import { Champ } from '@/components/ui/Champ';
import { Feuille } from '@/components/ui/Feuille';
import { SaisieCode } from '@/components/ui/SaisieCode';
import { useCompteARebours } from '@/hooks/useCompteARebours';
import { cle, useMessageChamp, useMessageErreur } from '@/hooks/useErreurs';
import { api, lire } from '@/lib/api/navigateur';
import type { EtapeAttendue } from '@/lib/api/services';
import { formaterDuree } from '@/lib/format';
import { BoutonTexte, TitreAuth } from './elements';

interface Props {
  etape: EtapeAttendue;
  /** L'API remplace l'étape à chaque nouveau code. */
  surNouvelleEtape: (etape: EtapeAttendue) => void;
  /** Valide le code et ouvre la session, ou lève une erreur. */
  surCode: (code: string) => Promise<unknown>;
}

export function EtapeCodeEmail({ etape, surNouvelleEtape, surCode }: Props) {
  const t = useTranslations('authentification.verification');
  const messageErreur = useMessageErreur();
  const [code, setCode] = useState('');
  const [erreur, setErreur] = useState<string>();
  const [envoi, setEnvoi] = useState(false);
  const [modification, setModification] = useState(false);
  const { restant, relancer } = useCompteARebours(etape.secondesAvantRenvoi ?? 0);
  const estInscription = etape.etape === 'verificationEmail';

  const remplacer = (suivante: EtapeAttendue) => {
    setCode('');
    setErreur(undefined);
    relancer(suivante.secondesAvantRenvoi ?? 0);
    surNouvelleEtape(suivante);
  };
  const verifier = async (evenement: FormEvent) => {
    evenement.preventDefault();
    setEnvoi(true);
    setErreur(undefined);
    try {
      await surCode(code);
    } catch (e) {
      setCode('');
      setErreur(messageErreur(e));
      setEnvoi(false);
    }
  };
  const renvoyer = async () => {
    try {
      const body = { jetonEtape: etape.jetonEtape };
      remplacer(await lire(api.client.POST('/v1/auth/renvoi-code', { body })));
    } catch (e) {
      setErreur(messageErreur(e));
    }
  };

  return (
    <>
      <TitreAuth
        pastille={{ icone: EnvelopeSimpleIcon }}
        titre={t(estInscription ? 'titreEmail' : 'titreConnexion')}
        texte={t.rich(estInscription ? 'texteEmail' : 'texteConnexion', {
          destination: etape.destination ?? '',
          fort: (texte) => <strong className="font-semibold text-text">{texte}</strong>,
        })}
      />
      <form onSubmit={(e) => void verifier(e)} className="flex flex-col gap-4">
        <SaisieCode libelle={t('code')} valeur={code} surChangement={setCode} erreur={erreur} autoFocus />
        <BoutonTexte disabled={restant > 0} onClick={() => void renvoyer()}>
          {restant > 0 ? t('renvoyerDans', { temps: formaterDuree(restant) }) : t('renvoyer')}
        </BoutonTexte>
        <Bouton type="submit" chargement={envoi} disabled={code.length < 6}>
          {t('verifier')}
        </Bouton>
        {estInscription && <BoutonTexte onClick={() => setModification(true)}>{t('modifierEmail')}</BoutonTexte>}
      </form>
      <Feuille ouverte={modification} surFermeture={() => setModification(false)} titre={t('modifierEmail')}>
        <ModificationEmail
          jetonEtape={etape.jetonEtape}
          surEnvoi={(suivante) => {
            setModification(false);
            remplacer(suivante);
          }}
        />
      </Feuille>
    </>
  );
}

const schemaEmail = z.object({ email: z.string().trim().pipe(z.email(cle('email'))) });

function ModificationEmail(props: { jetonEtape: string; surEnvoi: (etape: EtapeAttendue) => void }) {
  const t = useTranslations('authentification');
  const messageErreur = useMessageErreur();
  const messageChamp = useMessageChamp();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schemaEmail), defaultValues: { email: '' } });

  const envoyer = handleSubmit(async ({ email }) => {
    try {
      const body = { jetonEtape: props.jetonEtape, email };
      props.surEnvoi(await lire(api.client.PATCH('/v1/auth/inscription/email', { body })));
    } catch (erreur) {
      setError('root', { message: messageErreur(erreur) });
    }
  });

  return (
    <form onSubmit={(e) => void envoyer(e)} noValidate className="flex flex-col gap-4">
      <Champ
        {...register('email')}
        type="email"
        autoComplete="email"
        libelle={t('verification.nouvelEmail')}
        icone={EnvelopeSimpleIcon}
        placeholder={t('emailExemple')}
        erreur={errors.root?.message ?? messageChamp(errors.email)}
      />
      <Bouton type="submit" chargement={isSubmitting}>
        {t('verification.envoyerCode')}
      </Bouton>
    </form>
  );
}
