import { useLocale } from 'next-intl';
import { createContext, useContext, useState } from 'react';
import { useModificationsEnAttente, usePermissions } from '@/hooks/useDonnees';
import type { Modification } from '@/lib/api/services';
import { analyserSaisie, enSaisie, estModifie, type Entree, type Reglage, type Saisie } from './reglages';

export interface Brouillon {
  entrees: Entree[];
  lire: (reglage: Reglage) => Saisie;
  changer: (reglage: Reglage, saisie: Saisie) => void;
  modifie: (reglage: Reglage) => boolean;
  /** Clé du message d'erreur d'une saisie modifiée. */
  erreur: (reglage: Reglage) => ReturnType<typeof analyserSaisie>['erreur'];
  /** Demande déjà ouverte sur la même ligne : l'API refuse d'en ouvrir une seconde. */
  attente: (reglage: Reglage) => Modification | undefined;
  verrouille: (reglage: Reglage) => boolean;
  estValide: boolean;
  vider: () => void;
}

/** Valeurs saisies et pas encore envoyées. Une saisie ramenée à la valeur en place n'en fait plus partie. */
export function useBrouillon(): Brouillon {
  const langue = useLocale();
  const { agir } = usePermissions();
  const { data: enAttente } = useModificationsEnAttente();
  const [saisies, setSaisies] = useState<Record<string, Entree>>({});
  const entrees = Object.values(saisies).filter(({ reglage, saisie }) => estModifie(reglage, saisie, langue));
  const attente = ({ ligne }: Reglage) => enAttente?.find((m) => `${m.entite}:${m.idEntite}` === ligne);

  return {
    entrees,
    lire: (reglage) => saisies[reglage.id]?.saisie ?? enSaisie(reglage, langue),
    changer: (reglage, saisie) =>
      setSaisies((precedentes) => {
        const suivantes = { ...precedentes, [reglage.id]: { reglage, saisie } };
        if (saisie === enSaisie(reglage, langue)) delete suivantes[reglage.id];
        return suivantes;
      }),
    modifie: ({ id }) => entrees.some(({ reglage }) => reglage.id === id),
    erreur: ({ id }) => {
      const entree = saisies[id];
      return entree && analyserSaisie(entree.reglage, entree.saisie, langue).erreur;
    },
    attente,
    verrouille: (reglage) => !agir(reglage.permission) || attente(reglage) !== undefined,
    estValide: entrees.every(({ reglage, saisie }) => analyserSaisie(reglage, saisie, langue).erreur === undefined),
    vider: () => setSaisies({}),
  };
}

export const ContexteBrouillon = createContext<Brouillon | null>(null);

export function useBrouillonPartage(): Brouillon {
  const brouillon = useContext(ContexteBrouillon);
  if (!brouillon) throw new Error('Un réglage doit être placé dans un EcranReglages.');
  return brouillon;
}
