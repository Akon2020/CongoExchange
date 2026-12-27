'use client';

import clsx from 'clsx';
import { useTranslations } from 'next-intl';
import { SelecteurLangue } from '@/components/commun/SelecteurLangue';
import { LogoAccueil } from '@/components/marque/Logo';
import { LienBouton } from '@/components/ui/Bouton';
import { Link, usePathname } from '@/i18n/navigation';
import { estActif } from '@/lib/navigation';
import { LIENS_PUBLICS } from './liens';
import { MenuPublic } from './MenuPublic';

/** Se superpose au bandeau sombre qui ouvre chaque page publique. */
export function EnTetePublic() {
  const t = useTranslations();
  const chemin = usePathname();

  return (
    <header className="absolute inset-x-0 top-0 z-10 text-white">
      <div className="conteneur flex h-20 items-center justify-between gap-4">
        <LogoAccueil />
        <nav aria-label={t('public.navigation.libelle')} className="hidden gap-7 bureau:flex">
          {LIENS_PUBLICS.map(({ cle, href }) => (
            <Link
              key={cle}
              href={href}
              aria-current={estActif(chemin, href) ? 'page' : undefined}
              className={clsx(
                'text-body font-medium transition hover:text-white',
                estActif(chemin, href) ? 'text-primary' : 'text-white/80',
              )}
            >
              {t(`public.navigation.${cle}`)}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-3">
          <div className="hidden items-center gap-3 bureau:flex">
            <SelecteurLangue surNuit />
            <Link href="/connexion" className="px-5 py-2.5 text-body font-bold">
              {t('commun.seConnecter')}
            </Link>
          </div>
          <div className="hidden tablette:block">
            <LienBouton href="/inscription" taille="compact">
              {t('commun.creerCompte')}
            </LienBouton>
          </div>
          <MenuPublic />
        </div>
      </div>
    </header>
  );
}
