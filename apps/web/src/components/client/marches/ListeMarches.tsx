'use client';

import clsx from 'clsx';
import { useLocale, useTranslations } from 'next-intl';
import { Courbe } from '@/components/ui/Courbe';
import { Etiquette } from '@/components/ui/Etiquette';
import { LogoCrypto } from '@/components/ui/LogoCrypto';
import { Link } from '@/i18n/navigation';
import type { Marche } from '@/lib/api/services';
import { abregerMontant, formaterPrix } from '@/lib/format';
import { BoutonFavori } from './BoutonFavori';
import { Variation } from './Variation';

const enBaisse = ({ variation24h }: Marche) => variation24h?.startsWith('-') ?? false;

export const lienMarche = (symbole: string) => `/marches/${symbole.toLowerCase()}`;

export const classePastille =
  'relative z-1 inline-flex min-h-9 items-center rounded-full px-4 text-label whitespace-nowrap transition active:scale-97';

interface Props {
  marches: Marche[];
  /** Sans favoris, volume ni actions, pour le tableau de bord. */
  resume?: boolean;
}

/** Liste sur mobile, tableau au-delà. Toute la ligne mène au détail de la crypto. */
export function ListeMarches({ marches, resume = false }: Props) {
  const t = useTranslations('client.marches');
  const langue = useLocale();
  const prixDe = ({ prixUsd }: Marche) => (prixUsd ? formaterPrix(prixUsd, '$', langue) : null);
  const sansCours = <span className="text-caption text-text-3">{t('sansCours')}</span>;

  return (
    <>
      <ul className="tablette:hidden">
        {marches.map((marche) => (
          <li key={marche.symbole} className="border-b border-divider last:border-b-0">
            <Link href={lienMarche(marche.symbole)} className="flex min-h-16 items-center gap-3 py-2.5">
              <LogoCrypto symbole={marche.symbole} />
              <span className="min-w-0 flex-1">
                <span className="block text-body font-semibold">{marche.nom}</span>
                <span className="block text-caption font-normal text-text-3">{marche.symbole}</span>
              </span>
              <span className="text-right">
                <span className="block text-body font-semibold">{prixDe(marche) ?? sansCours}</span>
                <Variation valeur={marche.variation24h} className="text-caption font-semibold" />
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <table className="hidden w-full text-left text-body-small tablette:table">
        <thead>
          <tr className="border-b border-divider text-overline text-text-3 uppercase">
            {!resume && (
              <th className="w-12">
                <span className="sr-only">{t('favoris')}</span>
              </th>
            )}
            <th className="px-2.5 py-2.5">{t('colonnes.crypto')}</th>
            <th className="px-2.5 py-2.5 text-right">{t('colonnes.prix')}</th>
            <th className="px-2.5 py-2.5 text-right">{t('colonnes.variation')}</th>
            {!resume && <th className="hidden px-2.5 py-2.5 text-right bureau:table-cell">{t('colonnes.volume')}</th>}
            <th className="hidden px-2.5 py-2.5 text-right bureau:table-cell">{t('colonnes.courbe')}</th>
            {!resume && (
              <th>
                <span className="sr-only">{t('colonnes.actions')}</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {marches.map((marche) => (
            <tr
              key={marche.symbole}
              className="relative border-b border-divider transition last:border-b-0 hover:bg-surface-2"
            >
              {!resume && (
                <td>
                  <BoutonFavori symbole={marche.symbole} nom={marche.nom} />
                </td>
              )}
              <td className="px-2.5 py-2.5">
                <Link
                  href={lienMarche(marche.symbole)}
                  className="flex items-center gap-3 after:absolute after:inset-0"
                >
                  <LogoCrypto symbole={marche.symbole} />
                  <span>
                    <span className="block font-semibold">{marche.nom}</span>
                    <span className="block text-caption font-normal text-text-2">{marche.symbole}</span>
                  </span>
                </Link>
              </td>
              <td className="px-2.5 py-2.5 text-right font-bold whitespace-nowrap">{prixDe(marche) ?? sansCours}</td>
              <td className="px-2.5 py-2.5 text-right font-semibold whitespace-nowrap">
                <Variation valeur={marche.variation24h} />
              </td>
              {!resume && (
                <td className="hidden px-2.5 py-2.5 text-right whitespace-nowrap text-text-2 bureau:table-cell">
                  {marche.volume24hUsd && abregerMontant(marche.volume24hUsd, '$', langue)}
                </td>
              )}
              <td className="hidden px-2.5 py-2.5 bureau:table-cell">
                <Courbe valeurs={marche.courbe7j} enBaisse={enBaisse(marche)} className="ml-auto h-8 w-24" />
              </td>
              {!resume && (
                <td className="py-2.5 pl-2.5">
                  <Actions marche={marche} />
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

function Actions({ marche: { symbole, nom, achatActif, venteActive } }: { marche: Marche }) {
  const t = useTranslations('client.marches');
  return (
    <span className="flex justify-end gap-2">
      {achatActif && (
        <Link
          href={`/acheter?crypto=${symbole}`}
          aria-label={t('acheterCrypto', { nom })}
          className={clsx(classePastille, 'bg-primary font-bold text-on-primary')}
        >
          {t('acheter')}
        </Link>
      )}
      {venteActive && (
        <Link
          href={`/vendre?crypto=${symbole}`}
          aria-label={t('vendreCrypto', { nom })}
          className={clsx(classePastille, 'hidden bg-surface-2 text-text-2 bureau:inline-flex')}
        >
          {t('vendre')}
        </Link>
      )}
      {!achatActif && !venteActive && <Etiquette>{t('suivi')}</Etiquette>}
    </span>
  );
}

/** Carte des plus fortes hausses, en tête de l'écran. */
export function CarteHausse({ marche }: { marche: Marche }) {
  const langue = useLocale();
  return (
    <Link
      href={lienMarche(marche.symbole)}
      className="rounded-lg bg-surface p-4 shadow-1 transition hover:bg-surface-2 dark:border dark:shadow-none"
    >
      <span className="flex items-center gap-3">
        <LogoCrypto symbole={marche.symbole} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-body-small font-semibold">{marche.nom}</span>
          <span className="block text-caption font-normal text-text-2">{marche.symbole}</span>
        </span>
        <Courbe valeurs={marche.courbe7j} enBaisse={enBaisse(marche)} className="h-8 w-20" />
      </span>
      <span className="mt-3 flex items-baseline justify-between gap-3">
        <span className="text-h3">{marche.prixUsd && formaterPrix(marche.prixUsd, '$', langue)}</span>
        <Variation valeur={marche.variation24h} className="text-label" />
      </span>
    </Link>
  );
}
