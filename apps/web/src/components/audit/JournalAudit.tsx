'use client';

import { CaretDownIcon, ListMagnifyingGlassIcon, ShieldCheckIcon } from '@phosphor-icons/react/ssr';
import { useInfiniteQuery, useMutation, useQuery } from '@tanstack/react-query';
import { useFormatter, useTranslations } from 'next-intl';
import { useState, type ComponentProps } from 'react';
import { ErreurChargement } from '@/components/commun/ErreurChargement';
import { Avatar } from '@/components/ui/Avatar';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton } from '@/components/ui/Bouton';
import { Carte } from '@/components/ui/Carte';
import { EtatVide, SqueletteLignes } from '@/components/ui/Etats';
import { usePermissions } from '@/hooks/useDonnees';
import { useMessageErreur } from '@/hooks/useErreurs';
import { Link } from '@/i18n/navigation';
import { api, lire } from '@/lib/api/navigateur';
import type { EvenementAudit } from '@/lib/api/services';
import { ACTIONS_AUDIT, resumerEvenement, useTextesAudit } from './textes';

type Periode = 'jour' | 'semaine' | 'tout';
const PERIODES: Periode[] = ['jour', 'semaine', 'tout'];

function debutPeriode(periode: Periode): string | undefined {
  if (periode === 'tout') return undefined;
  const debut = new Date();
  debut.setHours(0, 0, 0, 0);
  if (periode === 'semaine') debut.setDate(debut.getDate() - 6);
  return debut.toISOString();
}

export function JournalAudit() {
  const t = useTranslations('admin.audit');
  const { voir } = usePermissions();
  const { nommerAction } = useTextesAudit();
  const [periode, setPeriode] = useState<Periode>('semaine');
  const [idMembre, setIdMembre] = useState('');
  const [action, setAction] = useState('');

  const membres = useQuery({
    queryKey: ['equipe', 'membres'],
    queryFn: () => lire(api.equipe.GET('/v1/equipe/membres')),
    enabled: voir('equipe.voir'),
  });
  const journal = useInfiniteQuery({
    queryKey: ['audit', { periode, idMembre, action }],
    queryFn: ({ pageParam }) =>
      lire(
        api.equipe.GET('/v1/audit', {
          params: {
            query: {
              dateDebut: debutPeriode(periode),
              idMembre: idMembre || undefined,
              action: action || undefined,
              curseur: pageParam ?? undefined,
              limite: 50,
            },
          },
        }),
      ),
    initialPageParam: null as string | null,
    getNextPageParam: ({ curseurSuivant }) => curseurSuivant,
  });
  const domaines = {
    client: t('client'),
    membre: t('membre'),
    invitation: t('invitation'),
    configuration: t('configuration'),
  };
  const nomDansFiltre = (code: (typeof ACTIONS_AUDIT)[number]) =>
    `${domaines[code.split('.')[0] as keyof typeof domaines]} · ${nommerAction(code)}`;
  const evenements = journal.data?.pages.flatMap(({ donnees }) => donnees);

  return (
    <>
      <div className="flex flex-wrap gap-2.5">
        <Filtre
          aria-label={t('periode')}
          value={periode}
          onChange={({ target }) => setPeriode(target.value as Periode)}
        >
          {PERIODES.map((nom) => (
            <option key={nom} value={nom}>
              {t(`periodes.${nom}`)}
            </option>
          ))}
        </Filtre>
        {membres.data && (
          <Filtre
            aria-label={t('membre')}
            value={idMembre}
            onChange={({ target }) => setIdMembre(target.value)}
          >
            <option value="">{t('tousMembres')}</option>
            {membres.data.donnees.map((membre) => (
              <option key={membre.idMembre} value={membre.idMembre}>
                {membre.nomComplet}
              </option>
            ))}
          </Filtre>
        )}
        <Filtre aria-label={t('action')} value={action} onChange={({ target }) => setAction(target.value)}>
          <option value="">{t('toutesActions')}</option>
          {ACTIONS_AUDIT.map((code) => (
            <option key={code} value={code}>
              {nomDansFiltre(code)}
            </option>
          ))}
        </Filtre>
      </div>
      <Carte>
        {journal.isPending && <SqueletteLignes nombre={6} />}
        {journal.error && <ErreurChargement erreur={journal.error} surNouvelEssai={journal.refetch} />}
        {evenements?.length === 0 && (
          <EtatVide icone={ListMagnifyingGlassIcon} titre={t('vide')} texte={t('videTexte')} />
        )}
        {evenements && evenements.length > 0 && <TableauAudit evenements={evenements} />}
        {journal.hasNextPage && (
          <div className="mt-4 text-center">
            <Bouton
              variante="secondaire"
              taille="compact"
              chargement={journal.isFetchingNextPage}
              onClick={() => void journal.fetchNextPage()}
            >
              {t('plus')}
            </Bouton>
          </div>
        )}
      </Carte>
      <Integrite />
    </>
  );
}

function Filtre(props: Omit<ComponentProps<'select'>, 'className'>) {
  return (
    <div className="relative max-w-full">
      <select
        {...props}
        className="h-12 max-w-full cursor-pointer appearance-none truncate rounded-full bg-surface pr-10 pl-4 text-label shadow-1 bureau:h-10 dark:border dark:shadow-none"
      />
      <CaretDownIcon
        className="pointer-events-none absolute top-1/2 right-4 size-3.5 -translate-y-1/2 text-text-2"
        weight="bold"
        aria-hidden
      />
    </div>
  );
}

function TableauAudit({ evenements }: { evenements: EvenementAudit[] }) {
  const t = useTranslations('admin.audit');
  const format = useFormatter();
  const { nommerAction, nommerAuteur, nommerRole } = useTextesAudit();
  const dater = ({ dateAction }: EvenementAudit) =>
    format.dateTime(new Date(dateAction), { dateStyle: 'short', timeStyle: 'medium' });
  const adresse = ({ idEvenementAudit }: EvenementAudit) => `/admin/administration/audit/${idEvenementAudit}`;

  return (
    <>
      <ul className="bureau:hidden">
        {evenements.map((evenement) => (
          <li key={evenement.idEvenementAudit} className="border-b border-divider last:border-b-0">
            <Link href={adresse(evenement)} className="block py-3">
              <span className="flex items-start justify-between gap-3">
                <span className="text-body-small font-semibold">{nommerAction(evenement.action)}</span>
                <time dateTime={evenement.dateAction} className="shrink-0 text-caption text-text-3">
                  {dater(evenement)}
                </time>
              </span>
              <span className="mt-0.5 block text-caption text-text-2">{nommerAuteur(evenement)}</span>
              <span className="block truncate text-caption font-normal text-text-3">
                {resumerEvenement(evenement)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <table className="hidden w-full table-fixed text-left bureau:table">
        <thead>
          <tr className="border-b border-divider text-overline text-text-3 uppercase">
            <th className="w-40 py-2.5 pr-4">{t('colonnes.heure')}</th>
            <th className="w-56 py-2.5 pr-4">{t('colonnes.membre')}</th>
            <th className="w-52 py-2.5 pr-4">{t('colonnes.action')}</th>
            <th className="py-2.5 pr-4">{t('colonnes.detail')}</th>
            <th className="w-32 py-2.5">{t('colonnes.ip')}</th>
          </tr>
        </thead>
        <tbody>
          {evenements.map((evenement) => (
            <tr
              key={evenement.idEvenementAudit}
              className="relative border-b border-divider text-body-small transition last:border-b-0 hover:bg-surface-2"
            >
              <td className="py-3 pr-4 text-text-2">
                <time dateTime={evenement.dateAction}>{dater(evenement)}</time>
              </td>
              <td className="py-3 pr-4">
                <span className="flex items-center gap-2.5">
                  <Avatar nom={nommerAuteur(evenement)} taille="petit" neutre />
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{nommerAuteur(evenement)}</span>
                    <span className="block truncate text-caption text-text-3">{nommerRole(evenement)}</span>
                  </span>
                </span>
              </td>
              <td className="py-3 pr-4">
                {/* Le lien couvre toute la ligne. */}
                <Link href={adresse(evenement)} className="font-semibold after:absolute after:inset-0">
                  {nommerAction(evenement.action)}
                </Link>
              </td>
              <td className="truncate py-3 pr-4 text-text-2">{resumerEvenement(evenement)}</td>
              <td className="py-3 text-text-2">{evenement.adresseIpMasquee}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

function Integrite() {
  const t = useTranslations('admin.audit');
  const messageErreur = useMessageErreur();
  const verification = useMutation({ mutationFn: () => lire(api.equipe.GET('/v1/audit/verification')) });
  const { data, error } = verification;
  return (
    <>
      {error && <Bandeau ton="erreur">{messageErreur(error)}</Bandeau>}
      {data && (
        <Bandeau ton={data.estIntacte ? 'succes' : 'erreur'}>
          {data.estIntacte
            ? t('intact', { nombre: data.nombreVerifie })
            : t('rompu', { id: data.idPremiereRupture ?? '' })}
        </Bandeau>
      )}
      <Bandeau ton="neutre">
        <div className="flex flex-wrap items-center gap-3">
          <p className="flex-1 basis-60">{t('protection')}</p>
          <button
            type="button"
            onClick={() => verification.mutate()}
            disabled={verification.isPending}
            className="flex min-h-12 items-center gap-2 text-label disabled:text-text-3 bureau:min-h-0"
          >
            <ShieldCheckIcon className="size-4.5" weight="bold" aria-hidden />
            {t('verifier')}
          </button>
        </div>
      </Bandeau>
    </>
  );
}
