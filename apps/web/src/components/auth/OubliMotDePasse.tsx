'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircleIcon, EnvelopeSimpleIcon, KeyIcon } from '@phosphor-icons/react/ssr';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton, LienBouton } from '@/components/ui/Bouton';
import { Champ } from '@/components/ui/Champ';
import { ESPACES, type Espace } from '@/config/espaces';
import { useCompteARebours } from '@/hooks/useCompteARebours';
import { useParametreNombre } from '@/hooks/useDonnees';
import { cle, useMessageChamp, useMessageErreur } from '@/hooks/useErreurs';
import { servicesReinitialisation } from '@/lib/api/services';
import { formaterDuree } from '@/lib/format';
import { CadreAuth } from './CadreAuth';
import { BoutonTexte, LienTexte, NoteAuth, TitreAuth } from './elements';

const schema = z.object({ email: z.string().trim().pipe(z.email(cle('email'))) });

export function OubliMotDePasse({ espace }: { espace: Espace }) {
  const t = useTranslations('authentification');
  const admin = useTranslations('admin.acces');
  const minutes = useParametreNombre('motDePasse.lienValiditeMinutes');
  const [email, setEmail] = useState('');
  const estClient = espace === 'client';
  const panneau = estClient
    ? { titre: t('panneau.oubli.titre'), texte: minutes ? t('panneau.oubli.texte', { minutes }) : '' }
    : { titre: admin('panneauTitre'), texte: admin('panneauAudit'), avecExemple: false };

  return (
    <CadreAuth panneau={panneau}>
      {email ? (
        <LienEnvoye espace={espace} email={email} />
      ) : (
        <Demande espace={espace} minutes={minutes} surEnvoi={setEmail} />
      )}
    </CadreAuth>
  );
}

interface PropsDemande {
  espace: Espace;
  minutes: number | undefined;
  surEnvoi: (email: string) => void;
}

function Demande({ espace, minutes, surEnvoi }: PropsDemande) {
  const t = useTranslations('authentification');
  const admin = useTranslations('admin.acces');
  const messageErreur = useMessageErreur();
  const messageChamp = useMessageChamp();
  const estClient = espace === 'client';
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: { email: '' } });

  const envoyer = handleSubmit(async ({ email }) => {
    try {
      await servicesReinitialisation[espace].demander(email);
      surEnvoi(email);
    } catch (erreur) {
      setError('root', { message: messageErreur(erreur) });
    }
  });

  return (
    <>
      <TitreAuth
        pastille={{ icone: KeyIcon }}
        titre={t('oubli.titre')}
        texte={estClient ? t('oubli.texte') : minutes && admin('texteOubli', { minutes })}
      />
      <form onSubmit={(e) => void envoyer(e)} noValidate className="flex flex-col gap-4">
        {errors.root?.message && <Bandeau ton="erreur">{errors.root.message}</Bandeau>}
        <Champ
          {...register('email')}
          type="email"
          autoComplete="username"
          libelle={estClient ? t('email') : admin('email')}
          icone={EnvelopeSimpleIcon}
          placeholder={estClient ? t('emailExemple') : admin('emailExemple')}
          erreur={messageChamp(errors.email)}
        />
        <Bouton type="submit" chargement={isSubmitting} className="mt-2">
          {t('oubli.envoyer')}
        </Bouton>
      </form>
      <p className="mt-6 text-center text-body-small">
        <LienTexte href={ESPACES[espace].connexion}>{t('retourConnexion')}</LienTexte>
      </p>
      {!estClient && <NoteAuth>{admin('noteOubli')}</NoteAuth>}
    </>
  );
}

function LienEnvoye({ espace, email }: { espace: Espace; email: string }) {
  const t = useTranslations('authentification');
  const messageErreur = useMessageErreur();
  const delai = useParametreNombre('codes.delaiRenvoiSecondes') ?? 0;
  const { restant, relancer } = useCompteARebours(delai);
  const [erreur, setErreur] = useState<string>();

  const renvoyer = async () => {
    setErreur(undefined);
    relancer(delai);
    try {
      await servicesReinitialisation[espace].demander(email);
    } catch (e) {
      setErreur(messageErreur(e));
    }
  };

  return (
    <div role="status">
      <TitreAuth
        pastille={{ icone: CheckCircleIcon, ton: 'succes' }}
        titre={t('oubli.titreEnvoye')}
        texte={t.rich('oubli.texteEnvoye', {
          email,
          fort: (texte) => <strong className="font-semibold break-all text-text">{texte}</strong>,
        })}
      />
      <div className="flex flex-col gap-4">
        {erreur && <Bandeau ton="erreur">{erreur}</Bandeau>}
        <LienBouton href={ESPACES[espace].connexion} variante="secondaire">
          {t('retourConnexion')}
        </LienBouton>
        <BoutonTexte disabled={restant > 0} onClick={() => void renvoyer()}>
          {restant > 0 ? t('oubli.renvoyerDans', { temps: formaterDuree(restant) }) : t('oubli.renvoyer')}
        </BoutonTexte>
      </div>
    </div>
  );
}
