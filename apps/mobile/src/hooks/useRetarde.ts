import { useEffect, useState } from 'react';

/** Suit une valeur avec un léger retard, pour ne pas interroger l'API à chaque lettre saisie. */
export function useRetarde<T>(valeur: T, delai = 350): T {
  const [retardee, setRetardee] = useState(valeur);
  useEffect(() => {
    const minuterie = setTimeout(() => setRetardee(valeur), delai);
    return () => clearTimeout(minuterie);
  }, [valeur, delai]);
  return retardee;
}
