import type { Espace } from '@/config/espaces';

export type MotifFin = 'inactivite' | 'expiree';

const fins = new Map<Espace, MotifFin>();
const abonnes = new Set<() => void>();

/** Fin de session constatée dans cet onglet, affichée par `GardeSession`. */
export const finSession = {
  lire: (espace: Espace): MotifFin | null => fins.get(espace) ?? null,
  signaler(espace: Espace, motif: MotifFin) {
    if (fins.has(espace)) return;
    fins.set(espace, motif);
    abonnes.forEach((prevenir) => prevenir());
  },
  sAbonner(prevenir: () => void) {
    abonnes.add(prevenir);
    return () => {
      abonnes.delete(prevenir);
    };
  },
};

const cleActivite = (espace: Espace) => `ce_activite_${espace}`;

/** Dernière activité, partagée entre les onglets : un onglet oublié ne ferme pas celui qui sert. */
export const activite = {
  lire: (espace: Espace): number => Number(localStorage.getItem(cleActivite(espace))) || 0,
  noter: (espace: Espace) => localStorage.setItem(cleActivite(espace), String(Date.now())),
};
