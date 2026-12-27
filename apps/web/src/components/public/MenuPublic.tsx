'use client';

import { ListIcon, XIcon } from '@phosphor-icons/react/ssr';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { SelecteurLangue } from '@/components/commun/SelecteurLangue';
import { LienBouton } from '@/components/ui/Bouton';
import { Feuille } from '@/components/ui/Feuille';
import { Link } from '@/i18n/navigation';
import { LIENS_PUBLICS } from './liens';

export function MenuPublic() {
  const t = useTranslations();
  const [ouvert, setOuvert] = useState(false);
  const fermer = () => setOuvert(false);

  return (
    <div className="bureau:hidden">
      <button
        type="button"
        onClick={() => setOuvert(true)}
        aria-label={t('commun.ouvrirMenu')}
        className="grid size-12 place-items-center rounded-full bg-white/12 text-white"
      >
        <ListIcon className="size-5" weight="bold" aria-hidden />
      </button>
      <Feuille ouverte={ouvert} surFermeture={fermer} titre={t('commun.menu')} position="gauche">
        <div className="flex items-center justify-between p-4">
          <SelecteurLangue surNuit />
          <button
            type="button"
            onClick={fermer}
            aria-label={t('commun.fermer')}
            className="grid size-12 place-items-center rounded-full bg-white/12"
          >
            <XIcon className="size-5" aria-hidden />
          </button>
        </div>
        <nav aria-label={t('public.navigation.libelle')} className="flex flex-col px-4">
          {LIENS_PUBLICS.map(({ cle, href }) => (
            <Link
              key={cle}
              href={href}
              onClick={fermer}
              className="flex min-h-12 items-center rounded-md px-3 text-subtitle hover:bg-white/8"
            >
              {t(`public.navigation.${cle}`)}
            </Link>
          ))}
        </nav>
        <div className="mt-auto flex flex-col gap-3 p-4">
          <LienBouton href="/connexion" variante="contourNuit" onClick={fermer}>
            {t('commun.seConnecter')}
          </LienBouton>
          <LienBouton href="/inscription" onClick={fermer}>
            {t('commun.creerCompte')}
          </LienBouton>
        </div>
      </Feuille>
    </div>
  );
}
