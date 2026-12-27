import NetInfo from '@react-native-community/netinfo';
import { focusManager, onlineManager, QueryClient } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { ErreurApi } from './api/erreurs';

// Seul l'état de la connexion est lu : aucun serveur tiers n'est interrogé.
NetInfo.configure({ reachabilityShouldRun: () => false });

export const clientRequetes = new QueryClient({
  defaultOptions: {
    queries: {
      // Un refus de l'API ne change pas en insistant : seule une panne passagère justifie un nouvel essai.
      retry: (essais, erreur) => essais < 2 && (!(erreur instanceof ErreurApi) || erreur.estPassagere),
      staleTime: 30_000,
    },
    // Sans réseau, une opération échoue tout de suite. Par défaut, elle serait mise en attente
    // puis envoyée au retour du réseau, sans nouvelle confirmation du client.
    mutations: { retry: false, networkMode: 'always' },
  },
});

/** Relie les requêtes à l'état du réseau et au retour de l'application au premier plan. */
export function suivreReseau() {
  onlineManager.setEventListener((definir) =>
    NetInfo.addEventListener(({ isConnected }) => definir(isConnected !== false)),
  );
  const abonnement = AppState.addEventListener('change', (etat) => {
    focusManager.setFocused(etat === 'active');
  });
  return () => abonnement.remove();
}

export async function verifierConnexion() {
  const { isConnected } = await NetInfo.refresh();
  onlineManager.setOnline(isConnected !== false);
}

export function useEnLigne() {
  return useSyncExternalStore(
    (surChangement) => onlineManager.subscribe(surChangement),
    () => onlineManager.isOnline(),
    () => true,
  );
}
