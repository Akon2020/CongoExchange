'use client';

import { EyeIcon, EyeSlashIcon, WalletIcon } from '@phosphor-icons/react/ssr';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { classePastille, lienMarche } from '@/components/client/marches/ListeMarches';
import { Carte, EnTeteCarte } from '@/components/ui/Carte';
import { EtatVide } from '@/components/ui/Etats';
import { LogoCrypto } from '@/components/ui/LogoCrypto';
import { useFormaterDevise, useMarches } from '@/hooks/useActifs';
import { useSoldesMasques } from '@/hooks/useSoldesMasques';
import { Link } from '@/i18n/navigation';
import type { Portefeuille } from '@/lib/api/services';
import { formaterPrix, formaterQuantite } from '@/lib/format';

type Actif = Portefeuille['actifs'][number];

const estNul = ({ disponible, enAttente }: Actif) => disponible === '0' && enAttente === '0';

function useEcrireActif(codeDevise: string) {
  const t = useTranslations('client.portefeuille');
  const langue = useLocale();
  const formater = useFormaterDevise();
  const { voiler } = useSoldesMasques();
  return ({ disponible, enAttente, prixUsd, valeur }: Actif) => ({
    disponible: voiler(formaterQuantite(disponible, langue)),
    enAttente: voiler(formaterQuantite(enAttente, langue)),
    cours: prixUsd ? formaterPrix(prixUsd, '$', langue) : t('sansCours'),
    valeur: valeur === null ? t('sansCours') : voiler(formater(valeur, codeDevise)),
  });
}

function ListeActifs({ actifs, codeDevise }: { actifs: Actif[]; codeDevise: string }) {
  const t = useTranslations('client.portefeuille');
  const ecrire = useEcrireActif(codeDevise);
  return (
    <ul>
      {actifs.map((actif) => {
        const { disponible, enAttente, valeur } = ecrire(actif);
        return (
          <li key={actif.symbole} className="border-b border-divider last:border-b-0">
            <Link href={lienMarche(actif.symbole)} className="flex min-h-16 items-center gap-3 py-2.5">
              <LogoCrypto symbole={actif.symbole} />
              <span className="min-w-0 flex-1">
                <span className="block text-body font-semibold">{actif.nom}</span>
                <span className="block text-caption font-normal text-text-3">{actif.symbole}</span>
              </span>
              <span className="text-right">
                <span className="block text-body font-semibold">{disponible}</span>
                <span className="block text-caption font-normal text-text-3">{valeur}</span>
                {actif.enAttente !== '0' && (
                  <span className="block text-caption font-normal text-text-2">
                    {t('dontEnAttente', { montant: enAttente })}
                  </span>
                )}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Résumé du tableau de bord : les actifs détenus, ou les premiers proposés si tout est à zéro. */
export function ResumeActifs({ portefeuille: { actifs, codeDevise } }: { portefeuille: Portefeuille }) {
  const t = useTranslations('client.portefeuille');
  const detenus = actifs.filter((actif) => !estNul(actif));
  return (
    <Carte>
      <EnTeteCarte titre={t('actifs')} lien="/portefeuille" />
      <ListeActifs actifs={detenus.length > 0 ? detenus.slice(0, 4) : actifs.slice(0, 2)} codeDevise={codeDevise} />
    </Carte>
  );
}

export function TableauActifs({ portefeuille: { actifs, codeDevise } }: { portefeuille: Portefeuille }) {
  const t = useTranslations('client.portefeuille');
  const commun = useTranslations('client.actions');
  const ecrire = useEcrireActif(codeDevise);
  const { data: marches } = useMarches();
  const [sansNuls, setSansNuls] = useState(false);
  const visibles = sansNuls ? actifs.filter((actif) => !estNul(actif)) : actifs;
  const Icone = sansNuls ? EyeIcon : EyeSlashIcon;
  const services = new Map(marches?.map((marche) => [marche.symbole, marche]));

  return (
    <Carte>
      <EnTeteCarte titre={t('actifs')}>
        <button
          type="button"
          onClick={() => setSansNuls(!sansNuls)}
          className="flex min-h-8 items-center gap-2 text-left text-body-small text-text-2"
        >
          <Icone className="size-4.5 shrink-0" aria-hidden />
          {t(sansNuls ? 'afficherNuls' : 'masquerNuls')}
        </button>
      </EnTeteCarte>
      {visibles.length === 0 ? (
        <EtatVide icone={WalletIcon} titre={t('vide.titre')} texte={t('vide.texte')} />
      ) : (
        <>
          <div className="tablette:hidden">
            <ListeActifs actifs={visibles} codeDevise={codeDevise} />
          </div>
          <table className="hidden w-full text-left text-body-small tablette:table">
            <thead>
              <tr className="border-b border-divider text-overline text-text-3 uppercase">
                <th className="px-2 py-2.5">{t('colonnes.actif')}</th>
                <th className="px-2 py-2.5 text-right">{t('colonnes.disponible')}</th>
                <th className="hidden px-2 py-2.5 text-right bureau:table-cell">{t('colonnes.enAttente')}</th>
                <th className="hidden px-2 py-2.5 text-right min-[80rem]:table-cell">{t('colonnes.cours')}</th>
                <th className="px-2 py-2.5 text-right">{t('colonnes.valeur')}</th>
                <th>
                  <span className="sr-only">{t('colonnes.actions')}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {visibles.map((actif) => {
                const { disponible, enAttente, cours, valeur } = ecrire(actif);
                const { depotActif, retraitActif } = services.get(actif.symbole) ?? {};
                return (
                  <tr key={actif.symbole} className="relative border-b border-divider last:border-b-0 hover:bg-surface-2">
                    <td className="px-2 py-2.5">
                      <Link
                        href={lienMarche(actif.symbole)}
                        className="flex items-center gap-3 after:absolute after:inset-0"
                      >
                        <LogoCrypto symbole={actif.symbole} />
                        <span>
                          <span className="block font-semibold">{actif.nom}</span>
                          <span className="block text-caption font-normal text-text-2">{actif.symbole}</span>
                        </span>
                      </Link>
                    </td>
                    <td className="px-2 py-2.5 text-right font-bold whitespace-nowrap">{disponible}</td>
                    <td className="hidden px-2 py-2.5 text-right whitespace-nowrap text-text-2 bureau:table-cell">
                      {enAttente}
                    </td>
                    <td className="hidden px-2 py-2.5 text-right whitespace-nowrap min-[80rem]:table-cell">{cours}</td>
                    <td className="px-2 py-2.5 text-right font-bold whitespace-nowrap">{valeur}</td>
                    <td className="py-2.5 pl-2">
                      <span className="flex justify-end gap-1.5">
                        {depotActif && (
                          <Link
                            href={`/deposer?crypto=${actif.symbole}`}
                            aria-label={t('deposerCrypto', { nom: actif.nom })}
                            className={`${classePastille} bg-surface-2 text-text-2`}
                          >
                            {commun('deposer')}
                          </Link>
                        )}
                        {retraitActif && (
                          <Link
                            href={`/retirer?crypto=${actif.symbole}`}
                            aria-label={t('retirerCrypto', { nom: actif.nom })}
                            className={`${classePastille} bg-surface-2 text-text-2`}
                          >
                            {commun('retirer')}
                          </Link>
                        )}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </>
      )}
    </Carte>
  );
}
