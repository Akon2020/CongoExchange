import { useEffect, useSyncExternalStore } from 'react';

let dernierJeton: string | null = null;

function lireJeton(): string | null {
  const jeton = new URLSearchParams(window.location.hash.slice(1)).get('jeton');
  if (jeton) dernierJeton = jeton;
  return dernierJeton;
}

function sAbonner(prevenir: () => void) {
  window.addEventListener('hashchange', prevenir);
  return () => window.removeEventListener('hashchange', prevenir);
}

/**
 * Jeton d'un lien reçu par email. Il est placé après le `#` : il n'est jamais envoyé au serveur du
 * site ni écrit dans ses journaux. Il est retiré de l'adresse dès sa lecture.
 * `undefined` pendant le rendu serveur.
 */
export function useJetonAdresse(): string | null | undefined {
  const jeton = useSyncExternalStore(sAbonner, lireJeton, () => undefined);
  useEffect(() => {
    if (window.location.hash) window.history.replaceState(null, '', window.location.pathname);
  }, [jeton]);
  return jeton;
}
