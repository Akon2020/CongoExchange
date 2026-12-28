'use client';

import { useMutation } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { champRefuse } from '@/components/client/echanger/cotation';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton, BoutonTexte } from '@/components/ui/Bouton';
import { Champ, ChampSelection } from '@/components/ui/Champ';
import { Drapeau } from '@/components/ui/Drapeau';
import { Feuille } from '@/components/ui/Feuille';
import { PastilleOperateur } from '@/components/ui/PastilleOperateur';
import { SaisieCode } from '@/components/ui/SaisieCode';
import { useCompteARebours } from '@/hooks/useCompteARebours';
import { useCompte, usePays } from '@/hooks/useDonnees';
import { useActionComptes, useComptesMobileMoney } from '@/hooks/useEchange';
import { useMessageErreur } from '@/hooks/useErreurs';
import { servicesMobileMoney, type CompteMobileMoney } from '@/lib/api/services';
import { formaterDuree } from '@/lib/format';

/** Pays du client, avec ses opérateurs ouverts. */
export function usePaysDuCompte() {
  const { data: compte } = useCompte();
  const { data: pays } = usePays();
  return pays?.find(({ codeIso2 }) => codeIso2 === compte?.pays.codeIso2);
}

interface Props {
  ouverte: boolean;
  surFermeture: () => void;
  /** Opérateur proposé d'abord. */
  operateur?: string;
  /** Compte dont le numéro change : le nouveau prend sa place. */
  remplace?: CompteMobileMoney;
  surAjout?: (compte: CompteMobileMoney) => void;
}

/** Ajoute un numéro Mobile Money, confirmé par un code. */
export function AjoutCompte({ ouverte, surFermeture, remplace, ...props }: Props) {
  const t = useTranslations('client.mobileMoney');
  return (
    <Feuille ouverte={ouverte} surFermeture={surFermeture} titre={t(remplace ? 'changer' : 'ajouter')}>
      {/* Monté à l'ouverture : une saisie abandonnée ne revient pas. */}
      {ouverte && <Formulaire {...props} remplace={remplace} surFermeture={surFermeture} />}
    </Feuille>
  );
}

function Formulaire({ operateur: propose, remplace, surAjout, surFermeture }: Omit<Props, 'ouverte'>) {
  const t = useTranslations('client.mobileMoney');
  const messageErreur = useMessageErreur();
  const pays = usePaysDuCompte();
  const { data: comptes = [] } = useComptesMobileMoney();
  const operateurs = pays?.operateurs ?? [];
  const [choix, setChoix] = useState(propose ?? remplace?.operateur.code);
  const [numero, setNumero] = useState('');
  const [code, setCode] = useState('');
  const { restant, relancer } = useCompteARebours(0);
  const operateur = operateurs.find((o) => o.code === choix) ?? operateurs[0];
  const saisie = { operateur: operateur?.code ?? '', numero };

  const demande = useMutation({
    mutationFn: () => servicesMobileMoney.demanderCode(saisie),
    onSuccess: ({ secondesAvantRenvoi }) => {
      setCode('');
      ajout.reset();
      relancer(secondesAvantRenvoi);
    },
  });
  const ajout = useActionComptes(async () => {
    const liste = await servicesMobileMoney.ajouter({ ...saisie, code });
    const nouveau = liste.donnees.find((a) => !comptes.some((b) => b.idCompteMobileMoney === a.idCompteMobileMoney));
    if (nouveau) surAjout?.(nouveau);
    if (!remplace || !nouveau) return liste;
    if (remplace.estParDefaut) await servicesMobileMoney.choisirParDefaut(nouveau.idCompteMobileMoney);
    return servicesMobileMoney.retirer(remplace.idCompteMobileMoney);
  }, surFermeture);

  if (!pays) return null;
  if (demande.data) {
    return (
      <form
        className="flex flex-col gap-4"
        onSubmit={(evenement) => {
          evenement.preventDefault();
          ajout.mutate(undefined, { onError: () => setCode('') });
        }}
      >
        <p className="text-body-small text-text-2">
          {t.rich('codeEnvoye', {
            numero: demande.data.numero,
            fort: (texte) => <strong className="font-semibold text-text">{texte}</strong>,
          })}
        </p>
        <SaisieCode
          libelle={t('code')}
          valeur={code}
          surChangement={setCode}
          erreur={ajout.error || demande.error ? messageErreur(ajout.error ?? demande.error) : undefined}
          autoFocus
        />
        <div className="flex flex-wrap justify-between">
          <BoutonTexte disabled={restant > 0 || demande.isPending} onClick={() => demande.mutate()}>
            {restant > 0 ? t('renvoyerDans', { temps: formaterDuree(restant) }) : t('renvoyer')}
          </BoutonTexte>
          <BoutonTexte
            onClick={() => {
              demande.reset();
              ajout.reset();
            }}
          >
            {t('modifierNumero')}
          </BoutonTexte>
        </div>
        <Bouton type="submit" chargement={ajout.isPending} disabled={code.length < 6}>
          {t('confirmer')}
        </Bouton>
      </form>
    );
  }

  const erreurNumero = champRefuse(demande.error, 'numero') ? t('numeroInvalide') : undefined;
  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(evenement) => {
        evenement.preventDefault();
        demande.mutate();
      }}
    >
      {remplace && <Champ libelle={t('numeroActuel')} value={remplace.numeroMasque} disabled />}
      <ChampSelection
        libelle={t('operateur')}
        avant={operateur && <PastilleOperateur petite nom={operateur.nom} couleur={operateur.couleurMarque} />}
        value={operateur?.code}
        onChange={({ target }) => setChoix(target.value)}
      >
        {operateurs.map((o) => (
          <option key={o.code} value={o.code}>
            {o.nom}
          </option>
        ))}
      </ChampSelection>
      <Champ
        type="tel"
        inputMode="tel"
        autoComplete="tel-national"
        libelle={t('nouveauNumero')}
        avant={
          <span className="flex shrink-0 items-center gap-2 text-body font-semibold">
            <Drapeau code={pays.codeIso2} />
            {pays.indicatifTelephonique}
          </span>
        }
        value={numero}
        maxLength={30}
        onChange={({ target }) => setNumero(target.value)}
        erreur={erreurNumero ?? (demande.error ? messageErreur(demande.error) : undefined)}
      />
      <Bandeau>{t('aVotreNom')}</Bandeau>
      <Bouton type="submit" chargement={demande.isPending} disabled={!operateur || numero.trim().length < 4}>
        {t('recevoirCode')}
      </Bouton>
    </form>
  );
}
