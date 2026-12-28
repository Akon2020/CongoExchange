/** Formats acceptés par l'API, qui contrôle aussi le contenu. */
export const FORMATS_IMAGE = ['image/jpeg', 'image/png'];

/** Image lue en mémoire : rien à libérer, et rien n'est écrit sur l'appareil. */
export function lireEnAdresse(image: Blob): Promise<string> {
  return new Promise((resoudre, rejeter) => {
    const lecteur = new FileReader();
    lecteur.onload = () => resoudre(lecteur.result as string);
    lecteur.onerror = () => rejeter(lecteur.error ?? new Error('Image illisible'));
    lecteur.readAsDataURL(image);
  });
}

/** Taille en mégaoctets, avec une décimale et jamais zéro. */
export const enMegaoctets = (octets: number, langue: string) =>
  new Intl.NumberFormat(langue, { maximumFractionDigits: 1 }).format(Math.max(0.1, octets / 1024 / 1024));
