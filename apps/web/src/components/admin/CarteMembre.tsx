'use client';

import clsx from 'clsx';
import { useTranslations } from 'next-intl';
import { Avatar } from '@/components/ui/Avatar';
import { useProfilMembre } from '@/hooks/useDonnees';
import { Link, usePathname } from '@/i18n/navigation';
import { estActif } from '@/lib/navigation';

interface Props {
  classeLibelle?: string;
  surNavigation?: () => void;
}

/** Membre connecté, en bas du menu : mène à « Mon profil ». */
export function CarteMembre({ classeLibelle, surNavigation }: Props) {
  const t = useTranslations('admin.navigation');
  const { data } = useProfilMembre();
  const actif = estActif(usePathname(), '/admin/profil');
  if (!data) return null;
  return (
    <Link
      href="/admin/profil"
      onClick={surNavigation}
      title={t('monProfil')}
      aria-current={actif ? 'page' : undefined}
      className={clsx(
        'mt-4 flex min-h-14 items-center gap-3 rounded-md px-2 py-2 transition',
        actif ? 'bg-primary/15' : 'bg-white/6 hover:bg-white/10',
      )}
    >
      <Avatar nom={data.nomComplet} taille="petit" />
      <span className={clsx('min-w-0 flex-1', classeLibelle)}>
        <span className="block truncate text-label text-white">{data.nomComplet}</span>
        <span className="block truncate text-caption text-white/60">{data.role.nom}</span>
      </span>
    </Link>
  );
}
