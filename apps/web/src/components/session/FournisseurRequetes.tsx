'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { ErreurApi } from '@/lib/api/erreurs';

/**
 * Seules les lectures sont tentées de nouveau. Rien n'est relu sans action de la personne :
 * une requête automatique prolongerait la session d'un poste abandonné.
 */
const creerClientRequetes = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: false,
        refetchOnReconnect: false,
        retry: (essais, erreur) => essais < 2 && erreur instanceof ErreurApi && erreur.estPassagere,
      },
      mutations: { retry: false },
    },
  });

export function FournisseurRequetes({ children }: { children: ReactNode }) {
  const [client] = useState(creerClientRequetes);
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
