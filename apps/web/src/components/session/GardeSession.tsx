'use client';

import { ClockIcon } from '@phosphor-icons/react/ssr';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { Bouton } from '@/components/ui/Bouton';
import { Pastille } from '@/components/ui/Pastille';
import { ESPACES, type Espace } from '@/config/espaces';
import { useAllerA } from '@/hooks/useAdresse';
import { useSurveillanceSession } from '@/hooks/useSurveillanceSession';
import { usePathname } from '@/i18n/navigation';
import { fermerSession } from '@/lib/api/navigateur';
import { finSession, type MotifFin } from '@/lib/session';

/** Surveille la session de l'espace et couvre l'écran dès qu'elle est terminée. */
export function GardeSession({ espace, minutes }: { espace: Espace; minutes: number | undefined }) {
  useSurveillanceSession(espace, minutes);
  const motif = useSyncExternalStore(
    finSession.sAbonner,
    () => finSession.lire(espace),
    () => null,
  );
  return motif && <SessionTerminee espace={espace} motif={motif} minutes={minutes} />;
}

interface Props {
  espace: Espace;
  motif: MotifFin;
  minutes: number | undefined;
}

function SessionTerminee({ espace, motif, minutes }: Props) {
  const t = useTranslations('session');
  const chemin = usePathname();
  const allerA = useAllerA();
  const dialogue = useRef<HTMLDialogElement>(null);
  const { connexion, accueil } = ESPACES[espace];

  useEffect(() => {
    dialogue.current?.showModal();
  }, []);

  // Les cookies sont effacés avant de partir, même si la session a été fermée ailleurs.
  const partir = async (adresse: string) => {
    await fermerSession(espace).catch(() => undefined);
    allerA(adresse);
  };
  const seReconnecter = () =>
    partir(chemin === accueil ? connexion : `${connexion}?${new URLSearchParams({ suite: chemin }).toString()}`);

  return (
    <dialog
      ref={dialogue}
      aria-labelledby="session-terminee"
      onClose={() => void seReconnecter()}
      className="m-auto w-[calc(100%-2.5rem)] max-w-105 rounded-xl bg-bg-elevated p-7 text-center text-text shadow-3 backdrop:bg-scrim backdrop:backdrop-blur-md"
    >
      <Pastille icone={ClockIcon} ton="attention" className="mx-auto" />
      <h2 id="session-terminee" className="mt-5 text-h2">
        {t('titre')}
      </h2>
      <p className="mt-2 text-body text-text-2">
        {motif === 'inactivite' && minutes ? t('inactivite', { minutes }) : t('expiree')}
      </p>
      <div className="mt-6 flex flex-col gap-2.5">
        <Bouton onClick={() => void seReconnecter()}>{t('seReconnecter')}</Bouton>
        <Bouton variante="secondaire" onClick={() => void partir('/')}>
          {t('retourAccueil')}
        </Bouton>
      </div>
    </dialog>
  );
}
