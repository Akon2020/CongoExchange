import { useLocale } from 'next-intl';
import { getPathname } from '@/i18n/navigation';

/**
 * Change de page en rechargeant le document. À la connexion comme à la déconnexion, aucune donnée
 * de la session précédente ne reste ainsi en mémoire.
 */
export function useAllerA() {
  const locale = useLocale();
  return (chemin: string) => {
    window.location.assign(getPathname({ href: chemin, locale }));
  };
}
