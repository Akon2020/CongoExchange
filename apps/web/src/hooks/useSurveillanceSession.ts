import { useEffect } from 'react';
import type { Espace } from '@/config/espaces';
import { dernierRenouvellement, fermerSession, renouvelerSession } from '@/lib/api/navigateur';
import { activite, finSession } from '@/lib/session';

const EVENEMENTS = ['pointerdown', 'keydown', 'wheel', 'touchmove'] as const;
const PRECISION_MS = 5_000;
const CONTROLE_MS = 10_000;
const RENOUVELLEMENT_MS = 4 * 60_000;

/**
 * Ferme la session après le délai d'inactivité de l'API, et la prolonge tant que la personne lit ou
 * saisit sans rien envoyer. L'API applique le même délai de son côté.
 */
export function useSurveillanceSession(espace: Espace, minutesInactivite: number | undefined) {
  useEffect(() => {
    if (!minutesInactivite) return undefined;
    const delai = minutesInactivite * 60_000;
    const debut = Date.now();
    activite.noter(espace);

    const noter = () => {
      if (Date.now() - activite.lire(espace) > PRECISION_MS) activite.noter(espace);
    };
    const controler = () => {
      if (finSession.lire(espace)) return;
      const derniere = activite.lire(espace);
      if (Date.now() - derniere >= delai) {
        finSession.signaler(espace, 'inactivite');
        fermerSession(espace).catch(() => undefined);
        return;
      }
      const contact = Math.max(debut, dernierRenouvellement(espace));
      const estActive = derniere > contact;
      if (estActive && Date.now() - contact >= Math.min(RENOUVELLEMENT_MS, delai / 3)) {
        // Un échec réseau est repris au contrôle suivant.
        renouvelerSession(espace).catch(() => undefined);
      }
    };

    EVENEMENTS.forEach((nom) => window.addEventListener(nom, noter, { passive: true }));
    document.addEventListener('visibilitychange', controler);
    const horloge = setInterval(controler, CONTROLE_MS);
    return () => {
      EVENEMENTS.forEach((nom) => window.removeEventListener(nom, noter));
      document.removeEventListener('visibilitychange', controler);
      clearInterval(horloge);
    };
  }, [espace, minutesInactivite]);
}
