import { useSyncExternalStore } from 'react';

const sansAbonnement = () => () => undefined;

/**
 * Faux tant que le HTML du serveur est repris. Une partie de page reprise en dernier peut trouver des
 * données déjà chargées : elle doit d'abord afficher la même chose que le serveur.
 */
export function useEstHydrate(): boolean {
  return useSyncExternalStore(
    sansAbonnement,
    () => true,
    () => false,
  );
}
