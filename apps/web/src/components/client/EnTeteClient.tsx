import { ArrowLeftIcon, BellIcon, MagnifyingGlassIcon } from '@phosphor-icons/react/ssr';
import { useLocale, useTranslations } from 'next-intl';
import { BarreHaute, classeBoutonRond, FormulaireRecherche } from '@/components/commun/BarreHaute';
import { getPathname, Link } from '@/i18n/navigation';
import { AvatarCompte } from './AvatarCompte';

interface Props {
  titre: string;
  /** Page parente, pour un écran de détail. */
  retour?: string;
}

export function EnTeteClient({ titre, retour }: Props) {
  const t = useTranslations('client.navigation');
  const locale = useLocale();
  return (
    <BarreHaute
      titre={titre}
      avant={
        retour && (
          <Link href={retour} aria-label={t('retour')} className={`${classeBoutonRond} grid shrink-0`}>
            <ArrowLeftIcon className="size-5" weight="bold" aria-hidden />
          </Link>
        )
      }
    >
      <FormulaireRecherche action={getPathname({ href: '/activite', locale })} libelle={t('rechercher')} />
      <Link
        href="/activite"
        aria-label={t('rechercher')}
        className={`${classeBoutonRond} hidden tablette:grid bureau:hidden`}
      >
        <MagnifyingGlassIcon className="size-5" aria-hidden />
      </Link>
      <Link href="/notifications" aria-label={t('notifications')} className={`${classeBoutonRond} grid`}>
        <BellIcon className="size-5" aria-hidden />
      </Link>
      <Link
        href="/profil"
        className="relative grid size-12 place-items-center overflow-hidden rounded-full bg-primary text-on-primary bureau:size-10"
      >
        <AvatarCompte />
        <span className="sr-only">{t('profil')}</span>
      </Link>
    </BarreHaute>
  );
}
