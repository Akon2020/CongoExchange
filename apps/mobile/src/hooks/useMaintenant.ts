import { useEffect, useState } from 'react';

/** Heure actuelle, rafraîchie à intervalle régulier. */
export function useMaintenant(intervalle = 30_000): number {
  const [maintenant, setMaintenant] = useState(() => Date.now());
  useEffect(() => {
    const minuterie = setInterval(() => setMaintenant(Date.now()), intervalle);
    return () => clearInterval(minuterie);
  }, [intervalle]);
  return maintenant;
}
