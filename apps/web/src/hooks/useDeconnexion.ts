import { useMutation } from '@tanstack/react-query';
import { ESPACES, type Espace } from '@/config/espaces';
import { fermerSession } from '@/lib/api/navigateur';
import { useAllerA } from './useAdresse';

/** Ferme la session, puis quitte la page. En cas d'échec la session reste ouverte : l'écran doit le dire. */
export function useDeconnexion(espace: Espace) {
  const allerA = useAllerA();
  return useMutation({
    mutationFn: () => fermerSession(espace),
    onSuccess: () => allerA(ESPACES[espace].connexion),
  });
}
