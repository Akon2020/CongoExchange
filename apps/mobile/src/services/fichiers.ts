import { File, Paths } from 'expo-file-system';

export const lireFichier = (adresse: string): Promise<Uint8Array<ArrayBuffer>> => new File(adresse).bytes();

/** Efface une copie de travail. Un fichier rangé hors du dossier temporaire de l'application n'est jamais touché. */
export function effacerFichier(adresse: string) {
  if (!adresse.startsWith(Paths.cache.uri)) return;
  try {
    new File(adresse).delete();
  } catch {
    // Déjà effacé par le système : rien à faire.
  }
}
