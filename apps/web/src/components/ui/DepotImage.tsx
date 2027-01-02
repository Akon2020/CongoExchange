'use client';

import type { Icon } from '@phosphor-icons/react';
import { CheckCircleIcon, CircleNotchIcon, ImageIcon, WarningCircleIcon } from '@phosphor-icons/react/ssr';
import { useMutation } from '@tanstack/react-query';
import clsx from 'clsx';
import { useLocale, useTranslations } from 'next-intl';
import { useState, type DragEvent } from 'react';
import { useParametreNombre } from '@/hooks/useDonnees';
import { useMessageErreur } from '@/hooks/useErreurs';
import { enMegaoctets, FORMATS_IMAGE } from '@/lib/images';

interface Props<Image> {
  libelle: string;
  invite: string;
  icone?: Icon;
  /** Image déjà reçue par l'API. */
  recue?: { nom: string; octets: number };
  /** Une seule ligne, à côté d'un champ. */
  compact?: boolean;
  envoyer: (image: File) => Promise<Image>;
  /** Appelée sans image quand un nouvel envoi commence. */
  surImage: (image: Image | undefined) => void;
}

/** Zone où choisir ou glisser une image, envoyée aussitôt à l'API. */
export function DepotImage<Image>(props: Props<Image>) {
  const { libelle, invite, icone = ImageIcon, recue, compact = false, envoyer, surImage } = props;
  const t = useTranslations('client.identite.depot');
  const langue = useLocale();
  const messageErreur = useMessageErreur();
  const taille = useParametreNombre('fichiers.tailleMaxKycMo');
  const [survol, setSurvol] = useState(false);
  const [refus, setRefus] = useState<string>();
  const envoi = useMutation({ mutationFn: envoyer, onSuccess: surImage });

  const choisir = (image: File | undefined) => {
    if (!image || envoi.isPending) return;
    surImage(undefined);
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
  const Icone = erreur ? WarningCircleIcon : recue ? CheckCircleIcon : icone;
  const detail = envoi.isPending
    ? t('enCours')
    : (erreur ?? (recue ? t('recue', { nom: recue.nom, taille: enMegaoctets(recue.octets, langue) }) : invite));

  const taillePicto = compact ? 'size-5' : 'size-8';

  return (
    <label
      onDragOver={(evenement) => {
        evenement.preventDefault();
        setSurvol(true);
      }}
      onDragLeave={() => setSurvol(false)}
      onDrop={deposer}
      className={clsx(
        'flex cursor-pointer items-center justify-center border-2 border-dashed text-center transition',
        compact ? 'min-h-14 flex-wrap gap-x-2 rounded-md px-4 py-2' : 'min-h-42 flex-col gap-1.5 rounded-lg p-4',
        'has-focus-visible:outline-2 has-focus-visible:outline-offset-2',
        erreur
          ? 'border-danger bg-danger-soft'
          : recue
            ? 'border-success bg-success-soft'
            : survol
              ? 'border-primary bg-primary-soft'
              : 'bg-surface-2',
      )}
    >
      {envoi.isPending ? (
        <CircleNotchIcon className={clsx(taillePicto, 'animate-spin text-text-2')} aria-hidden />
      ) : (
        <Icone
          className={clsx(taillePicto, erreur ? 'text-danger' : recue ? 'text-success' : 'text-text-2')}
          weight={erreur || recue ? 'fill' : 'regular'}
          aria-hidden
        />
      )}
      <span className="text-body-small font-semibold">{libelle}</span>
      <span role="status" className="max-w-full text-caption font-normal wrap-anywhere text-text-2">
        {detail}
      </span>
      <input
        type="file"
        accept={FORMATS_IMAGE.join(',')}
        aria-label={libelle}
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
