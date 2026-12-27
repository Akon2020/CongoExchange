'use client';

import { ArrowLeftIcon } from '@phosphor-icons/react/ssr';
import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import { useFormatter, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { ErreurChargement } from '@/components/commun/ErreurChargement';
import { Bandeau } from '@/components/ui/Bandeau';
import { Carte } from '@/components/ui/Carte';
import { SqueletteLignes } from '@/components/ui/Etats';
import { Etiquette } from '@/components/ui/Etiquette';
import { Link } from '@/i18n/navigation';
import { api, lire } from '@/lib/api/navigateur';
import { useTextesAudit } from './textes';

export function DetailAudit({ idEvenement }: { idEvenement: string }) {
  const t = useTranslations('admin.audit');
  const format = useFormatter();
  const { nommerAction, nommerAuteur, nommerRole } = useTextesAudit();
  const evenement = useQuery({
    queryKey: ['audit', 'detail', idEvenement],
    queryFn: () =>
      lire(
        api.equipe.GET('/v1/audit/{idEvenementAudit}', { params: { path: { idEvenementAudit: idEvenement } } }),
      ),
    staleTime: Infinity,
  });
  const { data } = evenement;

  if (evenement.error) {
    return (
      <Carte>
        <ErreurChargement erreur={evenement.error} surNouvelEssai={evenement.refetch} />
      </Carte>
    );
  }
  if (!data) {
    return (
      <Carte>
        <SqueletteLignes nombre={6} />
      </Carte>
    );
  }
  const role = nommerRole(data);
  const contexte: [string, ReactNode][] = [
    [t('demandePar'), role ? `${nommerAuteur(data)} (${role})` : nommerAuteur(data)],
    [t('approuvePar'), data.approbateur?.nom ?? t('aucun')],
    [t('motif'), data.motif ?? t('aucun')],
    [t('element'), data.idEntite ? `${data.entite} ${data.idEntite}` : data.entite],
    [t('colonnes.ip'), data.adresseIpMasquee ?? t('aucun')],
    [t('appareil'), data.appareil ?? t('aucun')],
    [t('requete'), data.idRequete ?? t('aucun')],
    [t('empreinte'), <code key="empreinte">{data.empreinte}</code>],
    [t('precedente'), data.empreintePrecedente ? <code key="precedente">{data.empreintePrecedente}</code> : t('aucun')],
  ];

  return (
    <>
      <Link href="/admin/administration/audit" className="flex min-h-12 w-fit items-center gap-2 text-label">
        <ArrowLeftIcon className="size-4.5" weight="bold" aria-hidden />
        {t('retour')}
      </Link>
      <div className="grid items-start gap-4 tablette:gap-5 bureau:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Carte>
          <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2">
            <div className="min-w-60 flex-1">
              <p className="text-caption text-text-2">
                {t('evenement', {
                  id: data.idEvenementAudit,
                  date: format.dateTime(new Date(data.dateAction), {
                    dateStyle: 'long',
                    timeStyle: 'medium',
                  }),
                })}
              </p>
              <h2 className="text-h3">{nommerAction(data.action)}</h2>
            </div>
            <Etiquette>{data.action}</Etiquette>
          </div>
          {data.valeurAvant || data.valeurApres ? (
            <div className="grid gap-4 tablette:grid-cols-2">
              {data.valeurAvant && <Valeur titre={t('avant')} ton="danger" valeur={data.valeurAvant} />}
              {data.valeurApres && <Valeur titre={t('apres')} ton="success" valeur={data.valeurApres} />}
            </div>
          ) : (
            <p className="text-body-small text-text-2">{t('sansValeur')}</p>
          )}
        </Carte>
        <div className="flex flex-col gap-4 tablette:gap-5">
          <Carte>
            <h3 className="mb-2 text-h3">{t('contexte')}</h3>
            <dl>
              {contexte.map(([nom, valeur]) => (
                <div
                  key={nom}
                  className="flex justify-between gap-4 border-b border-divider py-2.5 text-body-small last:border-b-0"
                >
                  <dt className="shrink-0 text-text-2">{nom}</dt>
                  <dd className="min-w-0 text-right font-semibold break-words [&_code]:text-caption [&_code]:break-all">
                    {valeur}
                  </dd>
                </div>
              ))}
            </dl>
          </Carte>
          <Bandeau ton="neutre">{t('chaine')}</Bandeau>
        </div>
      </div>
    </>
  );
}

function Valeur({ titre, ton, valeur }: { titre: string; ton: 'danger' | 'success'; valeur: unknown }) {
  return (
    <div className="min-w-0">
      <h3 className={clsx('mb-2 text-label', ton === 'danger' ? 'text-danger' : 'text-success')}>{titre}</h3>
      <pre
        className={clsx(
          'rounded-md p-4 text-caption break-words whitespace-pre-wrap',
          ton === 'danger' ? 'bg-danger-soft' : 'bg-success-soft',
        )}
      >
        {JSON.stringify(valeur, null, 2)}
      </pre>
    </div>
  );
}
