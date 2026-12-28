import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { launchImageLibraryAsync } from 'expo-image-picker';
import { effacerFichier } from '@/services/fichiers';

/** Un document reste lisible à cette taille, et la photo passe sur un réseau mobile lent. */
const COTE_MAXIMAL = 2000;
const QUALITE = 0.8;

/**
 * Réduit une photo et la réécrit en JPEG : les formats que l'API refuse sont convertis, et les informations
 * cachées de l'original (lieu, date, appareil) disparaissent.
 */
export async function preparerPhoto(originale: string): Promise<string> {
  let image = await ImageManipulator.manipulate(originale).renderAsync();
  if (Math.max(image.width, image.height) > COTE_MAXIMAL) {
    const taille = image.width > image.height ? { width: COTE_MAXIMAL } : { height: COTE_MAXIMAL };
    image = await ImageManipulator.manipulate(image).resize(taille).renderAsync();
  }
  const { uri } = await image.saveAsync({ compress: QUALITE, format: SaveFormat.JPEG });
  effacerFichier(originale);
  return uri;
}

/** Photo choisie dans la galerie, ou `null` si la personne y renonce. */
export async function choisirPhoto(): Promise<string | null> {
  const { assets } = await launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
  return assets?.[0]?.uri ?? null;
}
