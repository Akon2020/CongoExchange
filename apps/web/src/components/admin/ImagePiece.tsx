'use client';

import clsx from 'clsx';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import { useState } from 'react';
import { ErreurChargement } from '@/components/commun/ErreurChargement';
import { Squelette } from '@/components/ui/Etats';
import { Feuille } from '@/components/ui/Feuille';

interface Props {
  nom: string;
  image: { data?: string; error: unknown; refetch: () => unknown };
  /** Fond de l'aperçu, à changer sur un bloc déjà gris. */
  fond?: string;
}

/** Aperçu d'une pièce reçue du client, agrandi dans une fenêtre. */
export function ImagePiece({ nom, image: { data: adresse, error, refetch }, fond = 'bg-surface-2' }: Props) {
  const t = useTranslations('admin.images');
  const [agrandie, setAgrandie] = useState(false);
  return (
    <>
      {error ? (
        <div className={clsx('rounded-lg', fond)}>
          <ErreurChargement erreur={error} surNouvelEssai={refetch} />
        </div>
      ) : adresse ? (
        <button
          type="button"
          onClick={() => setAgrandie(true)}
          aria-label={t('agrandir', { nom })}
          className={clsx('relative block h-50 w-full cursor-zoom-in overflow-hidden rounded-lg', fond)}
        >
          <Image src={adresse} alt="" fill unoptimized className="object-contain p-3" />
        </button>
      ) : (
        <Squelette className="h-50 rounded-lg" />
      )}
      <Feuille ouverte={agrandie} surFermeture={() => setAgrandie(false)} titre={nom} large>
        {agrandie && adresse && (
          <div className="relative h-[70dvh]">
            <Image src={adresse} alt={nom} fill unoptimized className="object-contain" />
          </div>
        )}
      </Feuille>
    </>
  );
}
