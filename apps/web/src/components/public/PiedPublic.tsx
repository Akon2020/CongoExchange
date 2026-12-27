import { EnvelopeSimpleIcon } from '@phosphor-icons/react/ssr';
import { useTranslations } from 'next-intl';
import { LogoAccueil } from '@/components/marque/Logo';
import { Link } from '@/i18n/navigation';

const COLONNES = [
  {
    titre: 'produit',
    liens: [
      { cle: 'acheter', href: '/acheter' },
      { cle: 'vendre', href: '/vendre' },
      { cle: 'tarifs', href: '/tarifs' },
      { cle: 'pays', href: '/pays' },
      { cle: 'parrainage', href: '/parrainage' },
    ],
  },
  {
    titre: 'entreprise',
    liens: [
      { cle: 'aPropos', href: '/a-propos' },
      { cle: 'partenaire', href: '/partenaire' },
      { cle: 'contact', href: '/contact' },
    ],
  },
  {
    titre: 'legal',
    liens: [
      { cle: 'conditions', href: '/legal/conditions-generales' },
      { cle: 'confidentialite', href: '/legal/politique-de-confidentialite' },
      { cle: 'risques', href: '/legal/avertissement-risques' },
    ],
  },
] as const;

export function PiedPublic() {
  const t = useTranslations('public.pied');
  return (
    <footer className="bg-night-deep text-white/70">
      <div className="conteneur pt-15 pb-8">
        <div className="grid gap-8 tablette:grid-cols-2 bureau:grid-cols-[1.45fr_1fr_1fr_1fr]">
          <div>
            <LogoAccueil className="w-fit text-white" />
            <p className="mt-3 text-body-small">{t('slogan')}</p>
            <Link
              href="/contact"
              aria-label={t('ecrire')}
              className="mt-4 grid size-12 place-items-center rounded-full bg-white/10 text-white"
            >
              <EnvelopeSimpleIcon className="size-5" aria-hidden />
            </Link>
          </div>
          {COLONNES.map(({ titre, liens }) => (
            <nav key={titre} aria-labelledby={`pied-${titre}`}>
              <h2 id={`pied-${titre}`} className="mb-3 text-body-small font-bold text-white">
                {t(titre)}
              </h2>
              <ul>
                {liens.map(({ cle, href }) => (
                  <li key={cle}>
                    <Link href={href} className="inline-block py-1.5 text-body-small transition hover:text-white">
                      {t(cle)}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="mt-10 border-t border-white/10 pt-5 text-label font-normal">
          <p>{t('avertissement')}</p>
          <p className="mt-1">{t('droits')}</p>
        </div>
      </div>
    </footer>
  );
}
