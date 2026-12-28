import { useSyncExternalStore } from 'react';

const CLE = 'soldes-masques';
const CHANGEMENT = 'soldes-masques';

function abonner(surChangement: () => void) {
  window.addEventListener(CHANGEMENT, surChangement);
  window.addEventListener('storage', surChangement);
  return () => {
    window.removeEventListener(CHANGEMENT, surChangement);
    window.removeEventListener('storage', surChangement);
  };
}

/** Choix de cacher les soldes, gardé sur cet appareil. `voiler` remplace un montant par des points. */
export function useSoldesMasques() {
  const masques = useSyncExternalStore(
    abonner,
    () => localStorage.getItem(CLE) === 'oui',
    () => false,
  );
  return {
    masques,
    basculer: () => {
      if (masques) localStorage.removeItem(CLE);
      else localStorage.setItem(CLE, 'oui');
      window.dispatchEvent(new Event(CHANGEMENT));
    },
    voiler: (montant: string) => (masques ? '••••' : montant),
  };
}
