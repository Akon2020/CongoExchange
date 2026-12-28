'use client';

import { ArrowLineDownIcon, ArrowLineUpIcon, HandCoinsIcon, ShoppingCartIcon } from '@phosphor-icons/react/ssr';
import clsx from 'clsx';
import { useTranslations } from 'next-intl';
import { useFormaterDevise } from '@/hooks/useActifs';
import { useSoldesMasques } from '@/hooks/useSoldesMasques';
import type { Portefeuille } from '@/lib/api/services';
import { avecSigne } from '@/lib/format';
import { ActionRonde, BoutonMasquer, ChoixDevise, Equivalent, ValeurTotale } from './elements';

const ACTIONS = [
  { cle: 'deposer', href: '/deposer', icone: ArrowLineDownIcon },
  { cle: 'retirer', href: '/retirer', icone: ArrowLineUpIcon },
  { cle: 'acheter', href: '/acheter', icone: ShoppingCartIcon },
  { cle: 'vendre', href: '/vendre', icone: HandCoinsIcon },
] as const;

/** Solde estimé sur fond de marque, dans les deux thèmes. */
export function CarteSolde({ portefeuille }: { portefeuille: Portefeuille }) {
  const t = useTranslations('client.portefeuille');
  const actions = useTranslations('client.actions');
  const formater = useFormaterDevise();
  const { voiler } = useSoldesMasques();
  const { variation24h, codeDevise, estComplete } = portefeuille;
  const enBaisse = variation24h.startsWith('-');
  return (
    <section
      aria-label={t('soldeEstime')}
      className="relative overflow-hidden rounded-xl bg-night-congo bg-linear-135 from-hero-gradient-1 via-hero-gradient-2 to-hero-gradient-3 p-5 text-white shadow-3 tablette:p-6"
    >
      <Vagues />
      <div className="relative">
        <div className="flex items-center justify-between gap-4 text-body-small text-white/75">
          <span className="flex items-center gap-1.5">
            {t('soldeEstime')}
            <BoutonMasquer />
          </span>
          <ChoixDevise codeDevise={codeDevise} surNuit />
        </div>
        <p className="mt-2">
          <ValeurTotale portefeuille={portefeuille} surNuit />
        </p>
        <p className="mt-1 flex flex-wrap gap-x-3 text-body-small text-white/75">
          <Equivalent portefeuille={portefeuille} />
          <span className={clsx(variation24h !== '0' && (enBaisse ? 'text-danger-sombre' : 'text-success-sombre'))}>
            {t('variation', { montant: voiler(avecSigne(formater(variation24h, codeDevise))) })}
          </span>
        </p>
        {!estComplete && <p className="mt-2 text-caption text-white/75">{t('incomplet')}</p>}
        <div className="mt-6 flex justify-between">
          {ACTIONS.map(({ cle, href, icone }) => (
            <ActionRonde key={cle} href={href} libelle={actions(cle)} icone={icone} style="nuit" />
          ))}
        </div>
      </div>
    </section>
  );
}

function Vagues() {
  return (
    <svg
      viewBox="0 0 300 100"
      preserveAspectRatio="none"
      aria-hidden
      className="absolute right-0 bottom-0 h-20 w-2/5 fill-none stroke-[1.5] opacity-60"
    >
      <path d="M0 84C90 30 180 70 300 4" className="stroke-wave-yellow" vectorEffect="non-scaling-stroke" />
      <path d="M20 94C110 42 200 80 300 24" className="stroke-wave-red" vectorEffect="non-scaling-stroke" />
      <path d="M44 100C130 56 220 90 300 44" className="stroke-wave-blue" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
