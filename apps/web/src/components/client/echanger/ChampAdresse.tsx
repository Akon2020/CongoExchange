'use client';

import { ClipboardTextIcon, WalletIcon } from '@phosphor-icons/react/ssr';
import { useTranslations } from 'next-intl';
import { Champ, ChampSelection } from '@/components/ui/Champ';
import { LogoCrypto, RESEAUX } from '@/components/ui/LogoCrypto';
import type { Crypto } from '@/lib/api/services';
import { ressembleAdresse } from '@/lib/adresses';

export const reseauxOuverts = (crypto: Crypto | undefined) => crypto?.reseaux.filter(({ estActif }) => estActif) ?? [];

interface PropsReseau {
  reseaux: Crypto['reseaux'];
  valeur?: string;
  surChoix: (code: string) => void;
}

export function ChoixReseau({ reseaux, valeur, surChoix }: PropsReseau) {
  const t = useTranslations('client.echange');
  return (
    <ChampSelection
      libelle={t('reseau')}
      avant={valeur && <LogoCrypto symbole={RESEAUX[valeur] ?? valeur} />}
      value={valeur}
      onChange={({ target }) => surChoix(target.value)}
    >
      {reseaux.map(({ code, nom }) => (
        <option key={code} value={code}>
          {nom}
        </option>
      ))}
    </ChampSelection>
  );
}

interface PropsAdresse {
  libelle: string;
  reseau: string;
  valeur: string;
  surSaisie: (adresse: string) => void;
  /** Refus de l'API. */
  erreur?: string;
}

export function ChampAdresse({ libelle, reseau, valeur, surSaisie, erreur }: PropsAdresse) {
  const t = useTranslations('client.echange');
  const estPlausible = ressembleAdresse(reseau, valeur);
  const coller = async () => surSaisie((await navigator.clipboard.readText()).trim());
  return (
    <Champ
      libelle={libelle}
      icone={WalletIcon}
      value={valeur}
      onChange={({ target }) => surSaisie(target.value.trim())}
      autoComplete="off"
      autoCapitalize="off"
      spellCheck={false}
      maxLength={128}
      valide={estPlausible && !erreur}
      aide={estPlausible ? t('adressePlausible', { reseau }) : undefined}
      erreur={erreur ?? (valeur.length >= 20 && !estPlausible ? t('adresseInvalide', { reseau }) : undefined)}
      apres={
        <button
          type="button"
          aria-label={t('collerAdresse')}
          title={t('collerAdresse')}
          // La lecture du presse-papiers peut être refusée : la saisie reste possible.
          onClick={() => void coller().catch(() => undefined)}
          className="-mr-2 grid size-12 shrink-0 place-items-center rounded-sm"
        >
          <ClipboardTextIcon className="size-5" aria-hidden />
        </button>
      }
    />
  );
}
