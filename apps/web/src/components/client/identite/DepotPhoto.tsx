'use client';

import { CheckCircleIcon, CircleNotchIcon, ImageIcon, UserFocusIcon, WarningCircleIcon } from '@phosphor-icons/react/ssr';
import { useMutation } from '@tanstack/react-query';
import clsx from 'clsx';
import { useLocale, useTranslations } from 'next-intl';
import { useState, type DragEvent } from 'react';
import type { FacePiece } from '@/components/identite/textes';
import { useParametreNombre } from '@/hooks/useDonnees';
import { useMessageErreur } from '@/hooks/useErreurs';
import { envoyerImageIdentite } from '@/lib/api/services';
import { enMegaoctets, FORMATS_IMAGE, lireEnAdresse } from '@/lib/images';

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

/** Zone où choisir ou glisser une photo, envoyée aussitôt à l'API. */
export function DepotPhoto({ face, photo, surPhoto }: Props) {
  const t = useTranslations('client.identite.depot');
  const faces = useTranslations('identite.faces');
  const langue = useLocale();
  const messageErreur = useMessageErreur();
  const taille = useParametreNombre('fichiers.tailleMaxKycMo');
  const [survol, setSurvol] = useState(false);
  const [refus, setRefus] = useState<string>();
  const envoi = useMutation({
    mutationFn: async (image: File): Promise<Photo> => {
      const [{ idFichier }, adresse] = await Promise.all([envoyerImageIdentite(face, image), lireEnAdresse(image)]);
      return { idFichier, nom: image.name, octets: image.size, adresse };
    },
    onSuccess: surPhoto,
  });

  const choisir = (image: File | undefined) => {
    if (!image || envoi.isPending) return;
    surPhoto(undefined);
    envoi.reset();
    const estLourde = taille !== undefined && image.size > taille * 1024 * 1024;
    const estAcceptee = FORMATS_IMAGE.includes(image.type);
    setRefus(!estAcceptee ? t('format') : estLourde ? t('taille', { taille }) : undefined);
    if (estAcceptee && !estLourde) envoi.mutate(image);
  };
  const deposer = (evenement: DragEvent) => {
    evenement.preventDefault();
    setSurvol(false);
    choisir(evenement.dataTransfer.files[0]);
  };

  const erreur = refus ?? (envoi.error ? messageErreur(envoi.error) : undefined);
  const Icone = erreur ? WarningCircleIcon : photo ? CheckCircleIcon : face === 'selfie' ? UserFocusIcon : ImageIcon;
  const detail = envoi.isPending
    ? t('enCours')
    : (erreur ??
      (photo
        ? t('recue', { nom: photo.nom, taille: enMegaoctets(photo.octets, langue) })
        : t(face === 'selfie' ? 'selfie' : 'invite')));

  return (
    <label
      onDragOver={(evenement) => {
        evenement.preventDefault();
        setSurvol(true);
      }}
      onDragLeave={() => setSurvol(false)}
      onDrop={deposer}
      className={clsx(
        'flex min-h-42 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border-2 border-dashed p-4 text-center transition',
        'has-focus-visible:outline-2 has-focus-visible:outline-offset-2',
        erreur
          ? 'border-danger bg-danger-soft'
          : photo
            ? 'border-success bg-success-soft'
            : survol
              ? 'border-primary bg-primary-soft'
              : 'bg-surface-2',
      )}
    >
      {envoi.isPending ? (
        <CircleNotchIcon className="size-8 animate-spin text-text-2" aria-hidden />
      ) : (
        <Icone
          className={clsx('size-8', erreur ? 'text-danger' : photo ? 'text-success' : 'text-text-2')}
          weight={erreur || photo ? 'fill' : 'regular'}
          aria-hidden
        />
      )}
      <span className="text-body-small font-semibold">{faces(face)}</span>
      <span role="status" className="max-w-full text-caption font-normal wrap-anywhere text-text-2">
        {detail}
      </span>
      <input
        type="file"
        accept={FORMATS_IMAGE.join(',')}
        aria-label={faces(face)}
        className="sr-only"
        onChange={({ target }) => {
          choisir(target.files?.[0]);
          // Le même fichier peut être choisi de nouveau après une erreur.
          target.value = '';
        }}
      />
    </label>
  );
}
