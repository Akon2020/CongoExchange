'use client';

import type { Icon } from '@phosphor-icons/react';
import {
  BellIcon,
  DatabaseIcon,
  FileTextIcon,
  GearSixIcon,
  IdentificationCardIcon,
  SealCheckIcon,
  SealWarningIcon,
  ShieldCheckIcon,
  SignOutIcon,
  UserIcon,
} from '@phosphor-icons/react/ssr';
import clsx from 'clsx';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { ErreurChargement } from '@/components/commun/ErreurChargement';
import { ID_CONTENU } from '@/components/commun/EvitementContenu';
import { Bandeau } from '@/components/ui/Bandeau';
import { Avatar } from '@/components/ui/Avatar';
import { Carte } from '@/components/ui/Carte';
import { Squelette } from '@/components/ui/Etats';
import { Etiquette } from '@/components/ui/Etiquette';
import { useDeconnexion } from '@/hooks/useDeconnexion';
import { useCompte, useNomPays } from '@/hooks/useDonnees';
import { useMessageErreur } from '@/hooks/useErreurs';
import { Link, usePathname } from '@/i18n/navigation';

const SECTIONS = [
  { cle: 'informations', href: '/profil', icone: UserIcon },
  { cle: 'securite', href: '/profil/securite', icone: ShieldCheckIcon },
  { cle: 'identite', href: '/profil/identite', icone: IdentificationCardIcon },
  { cle: 'notifications', href: '/profil/notifications', icone: BellIcon },
  { cle: 'preferences', href: '/profil/preferences', icone: GearSixIcon },
  { cle: 'donnees', href: '/profil/donnees', icone: DatabaseIcon },
  { cle: 'legal', href: '/profil/documents-legaux', icone: FileTextIcon },
] as const satisfies { cle: string; href: string; icone: Icon }[];

const LIGNE =
  'flex min-h-11 items-center gap-3 rounded-full px-4 text-label whitespace-nowrap transition bureau:min-h-12 bureau:rounded-md bureau:text-body-small bureau:font-semibold';

export function CadreProfil({ children }: { children: ReactNode }) {
  const t = useTranslations('client.profil');
  const commun = useTranslations('commun');
  const chemin = usePathname();
  const deconnexion = useDeconnexion('client');
  const messageErreur = useMessageErreur();

  return (
    <main id={ID_CONTENU} className="flex flex-col gap-4 px-5 pt-1 tablette:gap-5 tablette:p-6 bureau:px-8 bureau:py-7">
      <Resume />
      {deconnexion.error && <Bandeau ton="erreur">{messageErreur(deconnexion.error)}</Bandeau>}
      {/* Colonne à gauche sur grand écran, puces à faire défiler en dessous. */}
      <div className="grid items-start gap-4 tablette:gap-5 bureau:grid-cols-[16.5rem_minmax(0,1fr)]">
        <nav
          aria-label={t('sections.libelle')}
          className="-mx-5 overflow-x-auto px-5 tablette:mx-0 tablette:px-0 bureau:rounded-lg bureau:bg-surface bureau:p-3 bureau:shadow-1 dark:bureau:border dark:bureau:shadow-none"
        >
          <ul className="flex w-max gap-2 bureau:w-auto bureau:flex-col bureau:gap-1">
            {SECTIONS.map(({ cle, href, icone: Icone }) => {
              const actif = chemin === href;
              return (
                <li key={cle}>
                  <Link
                    href={href}
                    aria-current={actif ? 'page' : undefined}
                    className={clsx(
                      LIGNE,
                      actif
                        ? 'bg-text text-bg bureau:bg-primary-soft bureau:text-text dark:bureau:text-primary'
                        : 'bg-surface-2 text-text-2 bureau:bg-transparent bureau:hover:bg-surface-2',
                    )}
                  >
                    <Icone className="size-5 shrink-0" weight={actif ? 'fill' : 'regular'} aria-hidden />
                    {t(`sections.${cle}`)}
                  </Link>
                </li>
              );
            })}
            <li className="bureau:mt-2 bureau:border-t bureau:border-divider bureau:pt-2">
              <button
                type="button"
                onClick={() => deconnexion.mutate()}
                disabled={deconnexion.isPending}
                className={clsx(LIGNE, 'w-full bg-surface-2 text-danger bureau:bg-transparent')}
              >
                <SignOutIcon className="size-5 shrink-0" aria-hidden />
                {commun('seDeconnecter')}
              </button>
            </li>
          </ul>
        </nav>
        <div className="flex min-w-0 flex-col gap-4 tablette:gap-5">{children}</div>
      </div>
    </main>
  );
}

function Resume() {
  const t = useTranslations('client.profil.identite');
  const compte = useCompte();
  const nomPays = useNomPays();
  const { data } = compte;

  if (compte.error) {
    return (
      <Carte>
        <ErreurChargement erreur={compte.error} surNouvelEssai={compte.refetch} />
      </Carte>
    );
  }
  if (!data) {
    return (
      <Carte className="flex items-center gap-4">
        <Squelette className="size-16" />
        <div className="flex flex-1 flex-col gap-2.5">
          <Squelette className="h-4 w-40 max-w-full" />
          <Squelette className="h-3 w-56 max-w-full" />
        </div>
      </Carte>
    );
  }
  const nom = `${data.prenom} ${data.nom}`;
  const estVerifiee = data.niveauVerification > 0;
  return (
    <Carte className="flex flex-wrap items-center gap-4">
      <Avatar nom={nom} taille="grand" />
      <div className="min-w-0 flex-1 basis-44">
        <p className="truncate text-h3">{nom}</p>
        <p className="truncate text-body-small text-text-2">
          {data.emailMasque} · {nomPays(data.pays)}
        </p>
      </div>
      <Etiquette ton={estVerifiee ? 'success' : 'neutral'} icone={estVerifiee ? SealCheckIcon : SealWarningIcon}>
        {estVerifiee ? t('verifiee') : t('nonVerifiee')}
      </Etiquette>
    </Carte>
  );
}
