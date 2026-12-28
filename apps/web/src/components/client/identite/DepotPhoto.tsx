'use client';

import { UserFocusIcon } from '@phosphor-icons/react/ssr';
import { useTranslations } from 'next-intl';
import type { FacePiece } from '@/components/identite/textes';
import { DepotImage } from '@/components/ui/DepotImage';
import { envoyerImageIdentite } from '@/lib/api/services';
import { lireEnAdresse } from '@/lib/images';

export interface Photo {
  idFichier: string;
  nom: string;
  octets: number;
  /** Contenu, pour la relecture avant l'envoi. */
  adresse: string;
}

interface Props {
  face: FacePiece;
  photo?: Photo;
  surPhoto: (photo: Photo | undefined) => void;
}

export function DepotPhoto({ face, photo, surPhoto }: Props) {
  const t = useTranslations('client.identite.depot');
  const faces = useTranslations('identite.faces');
  const envoyer = async (image: File): Promise<Photo> => {
    const [{ idFichier }, adresse] = await Promise.all([envoyerImageIdentite(face, image), lireEnAdresse(image)]);
    return { idFichier, nom: image.name, octets: image.size, adresse };
  };
  const estSelfie = face === 'selfie';
  return (
    <DepotImage
      libelle={faces(face)}
      invite={t(estSelfie ? 'selfie' : 'invite')}
      icone={estSelfie ? UserFocusIcon : undefined}
      recue={photo}
      envoyer={envoyer}
      surImage={surPhoto}
    />
  );
}
