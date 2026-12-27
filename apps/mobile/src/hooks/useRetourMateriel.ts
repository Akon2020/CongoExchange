import { useEffect, useEffectEvent } from 'react';
import { BackHandler } from 'react-native';

/** Sur Android, remplace l'effet du bouton retour, par exemple pour revenir à l'étape précédente. */
export function useRetourMateriel(action: (() => void) | undefined) {
  const actif = action !== undefined;
  const revenir = useEffectEvent(() => {
    action?.();
    return true;
  });
  useEffect(() => {
    if (!actif) return;
    const abonnement = BackHandler.addEventListener('hardwareBackPress', () => revenir());
    return () => abonnement.remove();
  }, [actif]);
}
