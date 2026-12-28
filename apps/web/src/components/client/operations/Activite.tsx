'use client';

import {
  CalendarBlankIcon,
  CaretLeftIcon,
  CaretRightIcon,
  ClockCounterClockwiseIcon,
  FunnelSimpleIcon,
  MagnifyingGlassIcon,
  XIcon,
} from '@phosphor-icons/react/ssr';
import { useFormatter, useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { ErreurChargement } from '@/components/commun/ErreurChargement';
import { Bouton } from '@/components/ui/Bouton';
import { Carte } from '@/components/ui/Carte';
import { Puce } from '@/components/ui/Controles';
import { EtatVide, SqueletteLignes } from '@/components/ui/Etats';
import { EtiquetteStatut } from '@/components/ui/EtiquetteStatut';
import { Filtre } from '@/components/ui/Filtre';
import { useActivite, useMarches } from '@/hooks/useActifs';
import { Link, usePathname, useRouter } from '@/i18n/navigation';
import type { Marche, Operation } from '@/lib/api/services';
import { classeMontant, IconeOperation, LigneOperation } from './LigneOperation';
import { lienOperation, useDecrireOperation } from './textes';

const TYPES = {
  toutes: undefined,
  achats: 'achat',
  ventes: 'vente',
  depots: 'depot',
  retraits: 'retrait,retraitParrainage',
  conversions: 'conversion',
  envois: 'envoi',
} as const;
const STATUTS = {
  tous: undefined,
  enCours: 'initie,enAttentePaiement,paiementDeclare,enVerification,enTraitement',
  terminees: 'termine,confirme',
  echouees: 'echoue',
  annulees: 'annule',
} as const;
const JOURS = { toutes: undefined, semaine: 7, mois: 30, trimestre: 90, annee: 365 } as const;
const PAR_PAGE = 10;

/** Choix lu dans l'adresse ; une valeur inconnue vaut l'absence de filtre. */
function choisir<Choix extends object>(choix: Choix, valeur: string | null, defaut: keyof Choix): keyof Choix {
  return valeur && Object.hasOwn(choix, valeur) ? (valeur as keyof Choix) : defaut;
}

function ilYA(jours: number | undefined): string | undefined {
  if (!jours) return undefined;
  const debut = new Date();
  debut.setHours(0, 0, 0, 0);
  debut.setDate(debut.getDate() - jours + 1);
  return debut.toISOString();
}

/** Le nom d'une crypto se cherche par son symbole, une opération par le début de sa référence. */
function preciserRecherche(texte: string, marches: Marche[] = []): string | undefined {
  const debut = texte.toLowerCase();
  const crypto = debut.length > 2 && marches.find(({ nom }) => nom.toLowerCase().startsWith(debut));
  return crypto ? crypto.symbole : texte.replace(/[^A-Za-z0-9-]/g, '').slice(0, 20) || undefined;
}

export function Activite() {
  const t = useTranslations('client.operations');
  const adresse = useSearchParams();
  const chemin = usePathname();
  const routeur = useRouter();
  const [page, setPage] = useState(0);
  const { data: marches, isPending: marchesAttendus } = useMarches();

  const type = choisir(TYPES, adresse.get('type'), 'toutes');
  const statut = choisir(STATUTS, adresse.get('statut'), 'tous');
  const periode = choisir(JOURS, adresse.get('periode'), 'toutes');
  const recherche = adresse.get('recherche')?.trim() ?? '';
  const estFiltree = adresse.size > 0;

  const activite = useActivite(
    {
      type: TYPES[type],
      statut: STATUTS[statut],
      dateDebut: ilYA(JOURS[periode]),
      recherche: recherche ? preciserRecherche(recherche, marches) : undefined,
      limite: PAR_PAGE,
    },
    !recherche || !marchesAttendus,
  );

  function filtrer(changements: Record<string, string | undefined>) {
    const suite = new URLSearchParams(adresse);
    for (const [cle, valeur] of Object.entries(changements)) {
      if (valeur) suite.set(cle, valeur);
      else suite.delete(cle);
    }
    setPage(0);
    routeur.replace(suite.size > 0 ? `${chemin}?${suite}` : chemin, { scroll: false });
  }

  const pages = activite.data?.pages;
  const total = pages?.at(-1)?.total ?? 0;
  const operations = pages?.[page]?.donnees;
  const suivante = async () => {
    if (!pages?.[page + 1]) await activite.fetchNextPage();
    setPage(page + 1);
  };

  return (
    <Carte>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {(Object.keys(TYPES) as (keyof typeof TYPES)[]).map((nom) => (
          <Puce
            key={nom}
            active={nom === type}
            onClick={() => filtrer({ type: nom === 'toutes' ? undefined : nom })}
          >
            {t(`types.${nom}`)}
          </Puce>
        ))}
        <div className="flex flex-wrap gap-2 bureau:ml-auto">
          <Filtre
            surCarte
            icone={CalendarBlankIcon}
            aria-label={t('periode')}
            value={periode}
            onChange={({ target }) => filtrer({ periode: target.value === 'toutes' ? undefined : target.value })}
          >
            {(Object.keys(JOURS) as (keyof typeof JOURS)[]).map((nom) => (
              <option key={nom} value={nom}>
                {t(`periodes.${nom}`)}
              </option>
            ))}
          </Filtre>
          <Filtre
            surCarte
            icone={FunnelSimpleIcon}
            aria-label={t('statut')}
            value={statut}
            onChange={({ target }) => filtrer({ statut: target.value === 'tous' ? undefined : target.value })}
          >
            {(Object.keys(STATUTS) as (keyof typeof STATUTS)[]).map((nom) => (
              <option key={nom} value={nom}>
                {t(`statuts.${nom}`)}
              </option>
            ))}
          </Filtre>
        </div>
        {recherche && (
          <button
            type="button"
            onClick={() => filtrer({ recherche: undefined })}
            aria-label={t('retirerRecherche', { recherche })}
            className="inline-flex min-h-9 max-w-full items-center gap-2 rounded-full bg-primary-soft px-4 text-label"
          >
            <span className="truncate">{recherche}</span>
            <XIcon className="size-3.5 shrink-0" weight="bold" aria-hidden />
          </button>
        )}
      </div>

      {activite.isPending && <SqueletteLignes nombre={6} />}
      {activite.error && !pages && <ErreurChargement erreur={activite.error} surNouvelEssai={activite.refetch} />}
      {total === 0 && pages && (
        <EtatVide
          icone={estFiltree ? MagnifyingGlassIcon : ClockCounterClockwiseIcon}
          titre={t(estFiltree ? 'aucune.titre' : 'vide.titre')}
          texte={t(estFiltree ? 'aucune.texte' : 'vide.texte')}
          action={
            estFiltree && (
              <Bouton variante="secondaire" onClick={() => routeur.replace(chemin, { scroll: false })}>
                {t('aucune.effacer')}
              </Bouton>
            )
          }
        />
      )}
      {operations && operations.length > 0 && (
        <>
          <Tableau operations={operations} />
          <Pagination
            page={page}
            nombre={operations.length}
            total={total}
            chargement={activite.isFetchingNextPage}
            surPrecedente={() => setPage(page - 1)}
            surSuivante={() => void suivante()}
          />
        </>
      )}
    </Carte>
  );
}

function Tableau({ operations }: { operations: Operation[] }) {
  const t = useTranslations('client.operations');
  const format = useFormatter();
  const decrire = useDecrireOperation();
  return (
    <>
      <ul className="tablette:hidden">
        {operations.map((operation) => (
          <LigneOperation key={operation.reference} operation={operation} />
        ))}
      </ul>
      <table className="hidden w-full text-left text-body-small tablette:table">
        <thead>
          <tr className="border-b border-divider text-overline text-text-3 uppercase">
            <th className="px-2.5 py-2.5">{t('colonnes.operation')}</th>
            <th className="px-2.5 py-2.5">{t('colonnes.date')}</th>
            <th className="hidden px-2.5 py-2.5 bureau:table-cell">{t('colonnes.reference')}</th>
            <th className="px-2.5 py-2.5 text-right">{t('colonnes.montant')}</th>
            <th className="hidden px-2.5 py-2.5 text-right bureau:table-cell">{t('colonnes.contrepartie')}</th>
            <th className="px-2.5 py-2.5">{t('colonnes.statut')}</th>
          </tr>
        </thead>
        <tbody>
          {operations.map((operation) => {
            const { titre, moyen, montant, contrepartie } = decrire(operation);
            return (
              <tr
                key={operation.reference}
                className="relative border-b border-divider transition last:border-b-0 hover:bg-surface-2"
              >
                <td className="px-2.5 py-2.5">
                  <Link
                    href={lienOperation(operation.reference)}
                    className="flex items-center gap-3 after:absolute after:inset-0"
                  >
                    <IconeOperation type={operation.type} />
                    <span>
                      <span className="block font-semibold">{titre}</span>
                      <span className="block text-caption font-normal text-text-2">{moyen}</span>
                    </span>
                  </Link>
                </td>
                <td className="px-2.5 py-2.5 whitespace-nowrap text-text-2">
                  <time dateTime={operation.dateCreation}>
                    {format.dateTime(new Date(operation.dateCreation), { dateStyle: 'short', timeStyle: 'short' })}
                  </time>
                </td>
                <td className="hidden px-2.5 py-2.5 whitespace-nowrap text-text-2 bureau:table-cell">
                  {operation.reference}
                </td>
                <td className="px-2.5 py-2.5 text-right font-bold">
                  <span className={classeMontant(operation)}>{montant}</span>
                </td>
                <td className="hidden max-w-44 px-2.5 py-2.5 text-right text-text-2 bureau:table-cell">
                  <span className="line-clamp-2">{contrepartie}</span>
                </td>
                <td className="px-2.5 py-2.5">
                  <EtiquetteStatut statut={operation.statut} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </>
  );
}

interface PropsPagination {
  page: number;
  nombre: number;
  total: number;
  chargement: boolean;
  surPrecedente: () => void;
  surSuivante: () => void;
}

function Pagination({ page, nombre, total, chargement, surPrecedente, surSuivante }: PropsPagination) {
  const t = useTranslations('client.operations');
  const pages = Math.ceil(total / PAR_PAGE);
  const classe =
    'grid size-12 place-items-center rounded-full bg-surface-2 transition disabled:text-text-disabled bureau:size-9';
  return (
    <div className="mt-4 flex items-center justify-between gap-4">
      <p className="text-caption text-text-2">{t('compte', { nombre, total })}</p>
      {pages > 1 && (
        <nav aria-label={t('pagination')} className="flex items-center gap-2">
          <button
            type="button"
            onClick={surPrecedente}
            disabled={page === 0}
            aria-label={t('precedente')}
            className={classe}
          >
            <CaretLeftIcon className="size-4" weight="bold" aria-hidden />
          </button>
          <span aria-live="polite" className="px-1 text-label whitespace-nowrap">
            {t('page', { page: page + 1, pages })}
          </span>
          <button
            type="button"
            onClick={surSuivante}
            disabled={page + 1 >= pages || chargement}
            aria-label={t('suivante')}
            className={classe}
          >
            <CaretRightIcon className="size-4" weight="bold" aria-hidden />
          </button>
        </nav>
      )}
    </div>
  );
}
