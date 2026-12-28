'use client';

import { CaretDownIcon } from '@phosphor-icons/react/ssr';
import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Champ } from '@/components/ui/Champ';
import { Drapeau } from '@/components/ui/Drapeau';
import { LogoCrypto } from '@/components/ui/LogoCrypto';
import { analyserDecimal } from '@/lib/format';

/** Les ordres sont tenus en dollars. */
export const DEVISE_ORDRES = 'USD';

export function UniteFixe({ unite, reseau }: { unite: string; reseau?: string }) {
  return (
    <span className="flex shrink-0 items-center gap-2 text-label">
      {unite === DEVISE_ORDRES ? <Drapeau code="US" /> : <LogoCrypto symbole={unite} reseau={reseau} />}
      {unite}
    </span>
  );
}

interface PropsChoix {
  libelle: string;
  valeur: string;
  options: { symbole: string }[];
  surChoix: (symbole: string) => void;
}

/** Crypto choisie dans le champ du montant. Seule, elle n'a pas de menu. */
export function ChoixCrypto({ libelle, valeur, options, surChoix }: PropsChoix) {
  if (options.length < 2) return <UniteFixe unite={valeur} />;
  return (
    <span className="relative flex shrink-0 items-center gap-2 text-label">
      <LogoCrypto symbole={valeur} />
      <select
        aria-label={libelle}
        value={valeur}
        onChange={({ target }) => surChoix(target.value)}
        className="h-12 cursor-pointer appearance-none bg-transparent pr-5 outline-offset-2 *:bg-bg-elevated *:text-text"
      >
        {options.map(({ symbole }) => (
          <option key={symbole} value={symbole}>
            {symbole}
          </option>
        ))}
      </select>
      <CaretDownIcon className="pointer-events-none absolute right-0 size-3.5" weight="bold" aria-hidden />
    </span>
  );
}

interface PropsMontant {
  libelle: string;
  saisie: string;
  surSaisie: (saisie: string) => void;
  unite: ReactNode;
  /** Montant maximal, au format de l'API, posé par le bouton « Max ». */
  maximum?: string;
  aide?: string;
  erreur?: string;
  autoFocus?: boolean;
}

export function ChampMontant({ libelle, saisie, surSaisie, unite, maximum, aide, erreur, autoFocus }: PropsMontant) {
  const t = useTranslations('client.echange');
  const langue = useLocale();
  return (
    <Champ
      montant
      libelle={libelle}
      avant={unite}
      value={saisie}
      onChange={({ target }) => surSaisie(target.value)}
      inputMode="decimal"
      autoComplete="off"
      placeholder="0"
      autoFocus={autoFocus}
      maxLength={30}
      aide={aide}
      erreur={erreur}
      apres={
        maximum !== undefined && (
          <button
            type="button"
            aria-label={t('toutUtiliser')}
            onClick={() => surSaisie(langue === 'en' ? maximum : maximum.replace('.', ','))}
            className="-mr-2 min-h-12 shrink-0 rounded-sm px-2 text-label text-primary-text"
          >
            {t('max')}
          </button>
        )
      }
    />
  );
}

/** Résultat du calcul, présenté comme un champ mais jamais saisi. */
export function MontantCalcule({ libelle, unite, valeur }: { libelle: string; unite: ReactNode; valeur?: string }) {
  return (
    <div className="flex flex-col gap-2">
      <p className="text-label text-text-2">{libelle}</p>
      <div className="flex h-14 items-center gap-3 rounded-md bg-surface-2 px-4">
        {unite}
        <output className="min-w-0 truncate text-h3">{valeur ?? <span className="text-text-3">0</span>}</output>
      </div>
    </div>
  );
}

export interface MontantSaisi {
  /** Au format de l'API, absent si la saisie est vide, nulle ou illisible. */
  valeur: string | null;
  estIllisible: boolean;
}

export function lireMontant(saisie: string, langue: string): MontantSaisi {
  const valeur = analyserDecimal(saisie, langue);
  return { valeur: valeur === '0' ? null : valeur, estIllisible: saisie.trim() !== '' && valeur === null };
}
