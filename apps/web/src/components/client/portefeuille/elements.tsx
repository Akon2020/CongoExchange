'use client';

import type { Icon } from '@phosphor-icons/react';
import { CaretDownIcon, EyeIcon, EyeSlashIcon, GiftIcon } from '@phosphor-icons/react/ssr';
import clsx from 'clsx';
import { useTranslations } from 'next-intl';
import { useChoixDevise, useDevisesAffichage, useFormaterDevise } from '@/hooks/useActifs';
import { useParametresPublics } from '@/hooks/useDonnees';
import { useSoldesMasques } from '@/hooks/useSoldesMasques';
import { Link } from '@/i18n/navigation';
import type { Portefeuille } from '@/lib/api/services';

/** Bouton « œil » : cache ou montre tous les soldes. */
export function BoutonMasquer() {
  const t = useTranslations('client.portefeuille');
  const { masques, basculer } = useSoldesMasques();
  const Icone = masques ? EyeSlashIcon : EyeIcon;
  return (
    <button
      type="button"
      aria-pressed={masques}
      aria-label={t('masquer')}
      onClick={basculer}
      className="grid size-8 place-items-center rounded-full"
    >
      <Icone className="size-4.5" aria-hidden />
    </button>
  );
}

/** Devise d'affichage du client, enregistrée dans ses préférences. */
export function ChoixDevise({ codeDevise, surNuit = false }: { codeDevise: string; surNuit?: boolean }) {
  const t = useTranslations('client.portefeuille');
  const { data: devises } = useDevisesAffichage();
  const choix = useChoixDevise();
  return (
    <span className={clsx('relative', surNuit ? 'text-white' : 'text-text-2')}>
      <select
        aria-label={t('devise')}
        value={choix.isPending ? choix.variables : codeDevise}
        disabled={choix.isPending}
        onChange={({ target }) => choix.mutate(target.value)}
        className={clsx(
          'h-9 cursor-pointer appearance-none rounded-full pr-8 pl-3.5 text-label',
          surNuit ? 'bg-white/12' : 'bg-surface-2',
        )}
      >
        {(devises ?? [{ code: codeDevise }]).map(({ code }) => (
          <option key={code} value={code} className="bg-surface text-text">
            {code}
          </option>
        ))}
      </select>
      <CaretDownIcon
        className="pointer-events-none absolute top-1/2 right-3 size-3.5 -translate-y-1/2"
        weight="bold"
        aria-hidden
      />
    </span>
  );
}

/** Valeur totale en grand, avec le symbole de la devise mis à part. */
export function ValeurTotale({ portefeuille, surNuit = false }: { portefeuille: Portefeuille; surNuit?: boolean }) {
  const formater = useFormaterDevise();
  const { voiler } = useSoldesMasques();
  // Le symbole suit le montant après une espace insécable (section 7.3 du design system).
  const [nombre = '', symbole] = formater(portefeuille.valeurTotale, portefeuille.codeDevise).split('\u00a0');
  return (
    <span className="flex flex-wrap items-baseline gap-x-1.5">
      <span className={nombre.length > 10 ? 'text-h1' : 'text-amount-xl'}>{voiler(nombre)}</span>
      <span className={clsx('text-h2', surNuit ? 'text-primary' : 'text-primary-text')}>{symbole}</span>
    </span>
  );
}

export function Equivalent({ portefeuille: { equivalentLocal } }: { portefeuille: Portefeuille }) {
  const formater = useFormaterDevise();
  const { voiler } = useSoldesMasques();
  if (!equivalentLocal) return null;
  return <span>≈ {voiler(formater(equivalentLocal.valeurTotale, equivalentLocal.codeDevise))}</span>;
}

interface PropsAction {
  href: string;
  libelle: string;
  icone: Icon;
  style: 'nuit' | 'principal' | 'neutre';
}

export function ActionRonde({ href, libelle, icone: Icone, style }: PropsAction) {
  return (
    <Link href={href} className="group flex min-w-16 flex-col items-center gap-2 text-label">
      <span
        className={clsx(
          'grid size-12 place-items-center rounded-md transition group-active:scale-97',
          { nuit: 'bg-white/12', principal: 'bg-primary text-on-primary', neutre: 'bg-surface-2' }[style],
        )}
      >
        <Icone className="size-5.5" aria-hidden />
      </span>
      {libelle}
    </Link>
  );
}

export function GainsParrainage({ gains }: { gains: Portefeuille['gainsParrainage'] }) {
  const t = useTranslations('client.portefeuille');
  const formater = useFormaterDevise();
  const { voiler } = useSoldesMasques();
  const { data: parametres } = useParametresPublics();
  // Des gains déjà acquis restent visibles si le programme est arrêté.
  if (parametres?.['parrainage.actif'] === false && gains.montant === '0') return null;
  return (
    <Link
      href="/parrainage"
      className="flex items-center gap-3 rounded-lg bg-primary-soft p-4 transition hover:brightness-98"
    >
      <span className="grid size-11 shrink-0 place-items-center rounded-md bg-primary text-on-primary">
        <GiftIcon className="size-5.5" weight="fill" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-body-small font-semibold">{t('gains.titre')}</span>
        <span className="block text-caption font-normal text-text-2">
          {t('gains.detail', {
            montant: voiler(formater(gains.montant, gains.codeDevise)),
            filleuls: gains.nombreFilleuls,
          })}
        </span>
      </span>
      <span className="text-label text-primary-text">{t(gains.montant === '0' ? 'gains.voir' : 'gains.retirer')}</span>
    </Link>
  );
}
