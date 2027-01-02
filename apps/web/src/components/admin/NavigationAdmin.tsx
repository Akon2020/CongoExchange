'use client';

import type { Icon } from '@phosphor-icons/react';
import { CaretRightIcon, SquaresFourIcon } from '@phosphor-icons/react/ssr';
import clsx from 'clsx';
import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';
import { Squelette } from '@/components/ui/Etats';
import { Symbole } from '@/components/marque/Logo';
import { env } from '@/config/env';
import { useResumeVerifications } from '@/hooks/useClients';
import { useModificationsEnAttente, usePermissions } from '@/hooks/useDonnees';
import { useResumeEnvois, useResumeOrdres, useResumeRetraits } from '@/hooks/useSuivi';
import { Link, usePathname } from '@/i18n/navigation';
import { estActif } from '@/lib/navigation';
import { CarteMembre } from './CarteMembre';
import { GROUPES_ADMIN, type CleGroupe, type CleLien } from './liens';

interface Props {
  /** Réduite aux icônes entre 768 et 1023 px ; toujours complète dans le menu mobile. */
  reductible?: boolean;
  surNavigation?: () => void;
}

/** Demandes qui attendent l'équipe, affichées à côté du lien qui y mène. */
function useAttentes(): Partial<Record<CleLien, { nombre: number; libelle: string }>> {
  const t = useTranslations('admin.navigation');
  const { voir } = usePermissions();
  const ordres = useResumeOrdres().data?.aTraiter ?? 0;
  const { data: retraits } = useResumeRetraits();
  // L'envoi des cryptos demande la seconde permission.
  const aTraiter = (retraits?.aApprouver ?? 0) + (voir('retraits.validerNiveau2') ? (retraits?.aEnvoyer ?? 0) : 0);
  const envois = useResumeEnvois().data?.bloques ?? 0;
  const identites = useResumeVerifications().data?.enAttente ?? 0;
  const modifications = useModificationsEnAttente().data?.length ?? 0;
  return {
    fileValidation: { nombre: ordres, libelle: t('ordresATraiter', { nombre: ordres }) },
    retraits: { nombre: aTraiter, libelle: t('retraitsATraiter', { nombre: aTraiter }) },
    transferts: { nombre: envois, libelle: t('envoisBloques', { nombre: envois }) },
    kyc: { nombre: identites, libelle: t('aVerifier', { nombre: identites }) },
    modifications: { nombre: modifications, libelle: t('aApprouver', { nombre: modifications }) },
  };
}

export function NavigationAdmin({ reductible = false, surNavigation }: Props) {
  const t = useTranslations('admin');
  const commun = useTranslations('commun');
  const chemin = usePathname();
  const { pretes, voir } = usePermissions();
  const attentes = useAttentes();
  const groupes = GROUPES_ADMIN.map((groupe) => ({
    ...groupe,
    liens: groupe.liens.filter(({ permission }) => voir(permission)),
  })).filter(({ liens }) => liens.length > 0);
  const groupeActif = groupes.find(({ liens }) => liens.some(({ href }) => estActif(chemin, href)))?.cle;
  // Un groupe ouvert à la main le reste jusqu'au prochain changement de page.
  const [choix, setChoix] = useState<{ chemin: string; groupe: CleGroupe } | null>(null);
  const groupeOuvert = choix?.chemin === chemin ? choix.groupe : groupeActif;

  const classeLibelle = reductible ? 'sr-only bureau:not-sr-only' : undefined;
  const classeLigne = clsx(
    'relative flex min-h-12 w-full items-center gap-3 rounded-sm px-3 text-left text-body-small font-medium transition bureau:min-h-10',
    reductible && 'justify-center bureau:justify-start',
  );

  /** Total des demandes en attente derrière un ou plusieurs liens. */
  const compter = (cles: readonly CleLien[]) => {
    const presentes = cles.flatMap((cle) => attentes[cle] ?? []).filter(({ nombre }) => nombre > 0);
    if (presentes.length === 0) return null;
    return (
      <span
        className={clsx(
          'grid h-5 min-w-5 place-items-center rounded-full bg-wave-red px-1.5 text-overline tracking-normal text-white',
          reductible && 'absolute top-1 right-1 bureau:static',
        )}
      >
        <span aria-hidden>{presentes.reduce((total, { nombre }) => total + nombre, 0)}</span>
        <span className="sr-only">{presentes.map(({ libelle }) => libelle).join(', ')}</span>
      </span>
    );
  };
  const lien = (href: string, libelle: string, Icone: Icon, actif: boolean, badge?: ReactNode) => (
    <Link
      href={href}
      title={libelle}
      onClick={surNavigation}
      aria-current={actif ? 'page' : undefined}
      className={clsx(classeLigne, actif ? 'bg-primary/15 text-primary' : 'text-white/85 hover:bg-white/6')}
    >
      <Icone className="size-5 shrink-0" weight={actif ? 'fill' : 'regular'} aria-hidden />
      <span className={clsx('flex-1', classeLibelle)}>{libelle}</span>
      {badge}
    </Link>
  );

  return (
    <div className={clsx('flex flex-1 flex-col py-5', reductible ? 'px-3 bureau:px-3.5' : 'px-3.5')}>
      <p className={clsx('flex items-center gap-2.5 px-2', reductible && 'justify-center bureau:justify-start')}>
        <Symbole className="size-8" />
        <span className={clsx('text-subtitle font-bold', classeLibelle)}>{commun('marque')}</span>
      </p>
      <p
        className={clsx(
          'mt-2.5 items-center gap-1.5 px-2 text-overline text-primary uppercase',
          reductible ? 'hidden bureau:flex' : 'flex',
        )}
      >
        <span aria-hidden className="size-1.5 rounded-full bg-success-sombre" />
        {t('enseigne', { environnement: t(`environnements.${env.environnement}`) })}
      </p>
      <nav aria-label={t('navigation.libelle')} className="mt-4">
        <ul className="flex flex-col gap-0.5">
          <li>{lien('/admin', t('navigation.tableauDeBord'), SquaresFourIcon, chemin === '/admin')}</li>
          {!pretes &&
            GROUPES_ADMIN.map(({ cle }) => (
              <li key={cle} className="flex h-12 items-center px-3 bureau:h-10">
                <Squelette className="h-3 w-full bg-white/12" />
              </li>
            ))}
          {groupes.map(({ cle, icone: Icone, liens }) =>
            cle === groupeOuvert ? (
              <li key={cle}>
                <p
                  className={clsx(
                    'text-overline text-white/60 uppercase',
                    reductible ? 'bureau:px-3 bureau:pt-5 bureau:pb-2' : 'px-3 pt-5 pb-2',
                  )}
                >
                  <span className={classeLibelle}>{t(`navigation.${cle}`)}</span>
                </p>
                <ul className="flex flex-col gap-0.5">
                  {liens.map((l) => (
                    <li key={l.cle}>
                      {lien(l.href, t(`navigation.${l.cle}`), l.icone, estActif(chemin, l.href), compter([l.cle]))}
                    </li>
                  ))}
                </ul>
              </li>
            ) : (
              <li key={cle}>
                <button
                  type="button"
                  title={t(`navigation.${cle}`)}
                  aria-expanded={false}
                  onClick={() => setChoix({ chemin, groupe: cle })}
                  className={clsx(classeLigne, 'text-white/60 hover:bg-white/6')}
                >
                  <Icone className="size-5 shrink-0" aria-hidden />
                  <span className={clsx('flex-1', classeLibelle)}>{t(`navigation.${cle}`)}</span>
                  {compter(liens.map((l) => l.cle))}
                  <CaretRightIcon className={clsx('size-4', reductible && 'hidden bureau:block')} aria-hidden />
                </button>
              </li>
            ),
          )}
        </ul>
      </nav>
      <div className="mt-auto">
        <CarteMembre classeLibelle={classeLibelle} surNavigation={surNavigation} />
      </div>
    </div>
  );
}
