'use client';

import type { Icon } from '@phosphor-icons/react';
import {
  HourglassMediumIcon,
  SealCheckIcon,
  WarningCircleIcon,
  XCircleIcon,
} from '@phosphor-icons/react/ssr';
import { useFormatter, useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';
import { ErreurChargement } from '@/components/commun/ErreurChargement';
import { Bouton, LienBouton } from '@/components/ui/Bouton';
import { Carte } from '@/components/ui/Carte';
import { SqueletteLignes, SuiviEtapes } from '@/components/ui/Etats';
import { Pastille } from '@/components/ui/Pastille';
import { useIdentite, useParametreNombre } from '@/hooks/useDonnees';
import type { Identite } from '@/lib/api/services';
import { DemandeIdentite } from './DemandeIdentite';

type Demande = NonNullable<Identite['demande']>;

export function VerificationIdentite() {
  const t = useTranslations('client.identite');
  const { data, error, refetch } = useIdentite();
  return (
    <Carte>
      <h2 className="mb-4 text-h3">{t('titre')}</h2>
      {error && <ErreurChargement erreur={error} surNouvelEssai={refetch} />}
      {!data && !error && <SqueletteLignes />}
      {data && <Contenu identite={data} />}
    </Carte>
  );
}

function Contenu({ identite: { etat, demande } }: { identite: Identite }) {
  const [nouvelEnvoi, setNouvelEnvoi] = useState(false);
  if (etat === 'verifiee') return <Verifiee demande={demande} />;
  if (etat === 'enAttente') return demande && <EnAttente demande={demande} />;
  if (etat !== 'nonVerifiee' && !nouvelEnvoi) {
    return <ARenvoyer etat={etat} motif={demande?.motif} surNouvelEnvoi={() => setNouvelEnvoi(true)} />;
  }
  return <DemandeIdentite />;
}

interface PropsResultat {
  icone: Icon;
  ton: 'succes' | 'information' | 'attention' | 'erreur';
  titre: string;
  children: ReactNode;
}

function Resultat({ icone, ton, titre, children }: PropsResultat) {
  return (
    <div className="flex flex-col items-center py-6 text-center">
      <Pastille icone={icone} ton={ton} className="size-21" />
      <h3 className="mt-5 text-h3">{titre}</h3>
      <div className="mt-2 max-w-md text-body-small text-text-2">{children}</div>
    </div>
  );
}

function Verifiee({ demande }: { demande: Demande | null }) {
  const t = useTranslations('client.identite.verifiee');
  const format = useFormatter();
  const date = demande?.dateDecision;
  return (
    <Resultat icone={SealCheckIcon} ton="succes" titre={t('titre')}>
      {date ? t('texteDate', { date: format.dateTime(new Date(date), { dateStyle: 'long' }) }) : t('texte')}
    </Resultat>
  );
}

function EnAttente({ demande: { typeDocument, dateSoumission } }: { demande: Demande }) {
  const t = useTranslations('client.identite.attente');
  const identite = useTranslations('client.identite');
  const types = useTranslations('identite.types');
  const format = useFormatter();
  const heures = useParametreNombre('kyc.delaiCibleHeures');
  const envoi = new Date(dateSoumission);
  return (
    <>
      <Resultat icone={HourglassMediumIcon} ton="information" titre={t('titre')}>
        {t('texte', {
          jour: format.dateTime(envoi, { day: 'numeric', month: 'long' }),
          heure: format.dateTime(envoi, { timeStyle: 'short' }),
        })}{' '}
        {heures && identite('delai', { heures })}
      </Resultat>
      <div className="mt-2">
        <SuiviEtapes
          etapes={[
            { titre: t('informations'), detail: t('informationsDetail'), etat: 'faite' },
            { titre: t('documents'), detail: t('documentsDetail', { document: types(typeDocument) }), etat: 'faite' },
            { titre: t('equipe'), detail: t('enCours'), etat: 'enCours' },
            { titre: t('fin'), etat: 'aVenir' },
          ]}
        />
      </div>
    </>
  );
}

interface PropsRenvoi {
  etat: 'refusee' | 'documentDemande';
  motif?: string | null;
  surNouvelEnvoi: () => void;
}

function ARenvoyer({ etat, motif, surNouvelEnvoi }: PropsRenvoi) {
  const t = useTranslations('client.identite.renvoi');
  const commun = useTranslations('commun');
  const estRefusee = etat === 'refusee';
  return (
    <>
      <Resultat
        icone={estRefusee ? XCircleIcon : WarningCircleIcon}
        ton={estRefusee ? 'erreur' : 'attention'}
        titre={t(`titres.${etat}`)}
      >
        {motif && <p className="break-words">{t('motif', { motif })}</p>}
        <p>{t('texte')}</p>
      </Resultat>
      <div className="flex flex-wrap justify-center gap-3">
        <Bouton onClick={surNouvelEnvoi}>{t('renvoyer')}</Bouton>
        <LienBouton href="/assistance" variante="contour">
          {commun('contacterAssistance')}
        </LienBouton>
      </div>
    </>
  );
}
