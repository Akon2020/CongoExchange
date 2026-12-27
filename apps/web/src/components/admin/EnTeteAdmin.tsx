import { BellIcon, MagnifyingGlassIcon } from '@phosphor-icons/react/ssr';
import clsx from 'clsx';
import { useTranslations } from 'next-intl';
import { BarreHaute, classeBoutonRond, FormulaireRecherche } from '@/components/commun/BarreHaute';
import { BoutonTheme } from '@/components/commun/BoutonTheme';
import { Link } from '@/i18n/navigation';
import { MenuAdmin } from './MenuAdmin';

const RECHERCHE = '/admin/clients/utilisateurs';

export function EnTeteAdmin({ titre }: { titre: string }) {
  const t = useTranslations('admin');
  return (
    <BarreHaute titre={titre} avant={<MenuAdmin />}>
      <FormulaireRecherche action={RECHERCHE} libelle={t('rechercher')} />
      <Link
        href={RECHERCHE}
        aria-label={t('rechercher')}
        className={clsx(classeBoutonRond, 'hidden tablette:grid bureau:hidden')}
      >
        <MagnifyingGlassIcon className="size-5" aria-hidden />
      </Link>
      <BoutonTheme className={clsx(classeBoutonRond, 'hidden tablette:grid')} />
      <Link
        href="/admin/notifications"
        aria-label={t('navigation.notifications')}
        className={clsx(classeBoutonRond, 'grid')}
      >
        <BellIcon className="size-5" aria-hidden />
      </Link>
    </BarreHaute>
  );
}
