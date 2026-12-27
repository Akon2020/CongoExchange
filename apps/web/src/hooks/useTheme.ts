'use client';

import { useTheme as useThemeStocke } from 'next-themes';
import { useSyncExternalStore } from 'react';

const THEMES = ['system', 'light', 'dark'] as const;
export type Theme = (typeof THEMES)[number];

const sansAbonnement = () => () => undefined;

/** Le choix est lu dans le navigateur : `system` est renvoyé pendant le rendu serveur et l'hydratation. */
export function useTheme() {
  const { theme, setTheme } = useThemeStocke();
  const hydrate = useSyncExternalStore(sansAbonnement, () => true, () => false);
  const actuel = (hydrate && THEMES.find((nom) => nom === theme)) || 'system';

  const passerAuSuivant = () => {
    setTheme(THEMES[(THEMES.indexOf(actuel) + 1) % THEMES.length] ?? 'system');
  };
  return { theme: actuel, passerAuSuivant };
}
