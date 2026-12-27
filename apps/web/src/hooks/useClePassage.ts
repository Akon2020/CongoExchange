import { useEffect, useState } from 'react';

/**
 * Clé qui change quand la page est quittée. Le routeur garde en mémoire les pages visitées : cette
 * clé remet à zéro un parcours sensible, pour qu'un retour arrière ne réaffiche pas ses secrets.
 */
export function useClePassage(): number {
  const [cle, setCle] = useState(0);
  useEffect(() => () => setCle((precedente) => precedente + 1), []);
  return cle;
}
