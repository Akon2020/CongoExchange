import { CheckCircleIcon, EyeIcon, MinusIcon } from '@phosphor-icons/react/ssr';
import { useTranslations } from 'next-intl';
import type { Roles } from '@/lib/api/services';

/** Défile dans son cadre sur petit écran ; la première colonne reste visible. */
export function MatriceRoles({ permissions, roles }: Roles) {
  const t = useTranslations('admin.equipe');
  return (
    <div
      role="region"
      aria-label={t('matrice')}
      tabIndex={0}
      className="relative -mx-4 overflow-x-auto px-4 tablette:-mx-6 tablette:px-6"
    >
      <table className="w-full min-w-230 border-collapse text-left">
        <thead>
          <tr className="border-b border-divider text-overline text-text-3">
            <th scope="col" className="sticky left-0 z-10 min-w-42 bg-surface py-2.5 pr-3 uppercase">
              {t('permission')}
            </th>
            {roles.map(({ code, nom }) => (
              <th key={code} scope="col" className="px-2 py-2.5 text-center tracking-normal">
                {nom}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {permissions.map(({ code, libelle }) => (
            <tr key={code} className="border-b border-divider last:border-b-0">
              <th scope="row" className="sticky left-0 z-10 bg-surface py-2.5 pr-3 text-label font-medium">
                {libelle}
              </th>
              {roles.map((role) => (
                <td key={role.code} className="px-2 py-2.5 text-center">
                  <Niveau niveau={role.permissions[code]} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Niveau({ niveau }: { niveau: 'complet' | 'lecture' | undefined }) {
  const t = useTranslations('admin.equipe.acces');
  if (niveau === 'lecture') {
    return (
      <span className="inline-flex items-center gap-1 text-caption font-bold text-info">
        <EyeIcon className="size-4" weight="fill" aria-hidden />
        {t('lecture')}
      </span>
    );
  }
  const Icone = niveau ? CheckCircleIcon : MinusIcon;
  return (
    <>
      <Icone
        className={`mx-auto size-4.5 ${niveau ? 'text-success' : 'text-text-disabled'}`}
        weight={niveau ? 'fill' : 'bold'}
        aria-hidden
      />
      <span className="sr-only">{niveau ? t('complet') : t('aucun')}</span>
    </>
  );
}
