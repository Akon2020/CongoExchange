import { useQuery } from '@tanstack/react-query';
import { api, envoyerImage, lire } from '@/services/api/client';
import type { components } from '@/services/api/schema';
import { effacerFichier, lireFichier } from '@/services/fichiers';
import type { Face } from './textes';

export const CLE_IDENTITE = ['identite'];

export function useIdentite(active = true) {
  return useQuery({ queryKey: CLE_IDENTITE, queryFn: () => lire(api.GET('/v1/identite')), enabled: active });
}

/** Envoie une photo, puis l'efface de l'appareil. */
export async function envoyerPhoto(face: Face, adresse: string): Promise<string> {
  const { idFichier } = await envoyerImage<components['schemas']['ImageIdentite']>(
    `/v1/identite/images/${face}`,
    await lireFichier(adresse),
  );
  effacerFichier(adresse);
  return idFichier;
}
