import { useEffect, useState } from 'react';

/** Secondes restantes, calculées sur l'heure réelle : un onglet en arrière-plan ne prend pas de retard. */
export function useCompteARebours(secondesInitiales: number) {
  const [depart, setDepart] = useState({ secondes: secondesInitiales });
  const [restant, setRestant] = useState(secondesInitiales);

  useEffect(() => {
    const debut = Date.now();
    const horloge = setInterval(() => {
      const reste = Math.max(0, depart.secondes - Math.floor((Date.now() - debut) / 1000));
      setRestant(reste);
      if (reste === 0) clearInterval(horloge);
    }, 500);
    return () => clearInterval(horloge);
  }, [depart]);

  const relancer = (secondes: number) => {
    setRestant(secondes);
    setDepart({ secondes });
  };
  return { restant, relancer };
}
