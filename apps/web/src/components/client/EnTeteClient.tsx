import { BellIcon, MagnifyingGlassIcon } from '@phosphor-icons/react/ssr';
import { useTranslations } from 'next-intl';
import { BarreHaute, classeBoutonRond, FormulaireRecherche } from '@/components/commun/BarreHaute';
import { Link } from '@/i18n/navigation';
import { AvatarCompte } from './AvatarCompte';

export function EnTeteClient({ titre }: { titre: string }) {
  const t = useTranslations('client.navigation');
  return (
    <BarreHaute titre={titre}>
      <FormulaireRecherche action="/activite" libelle={t('rechercher')} />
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
