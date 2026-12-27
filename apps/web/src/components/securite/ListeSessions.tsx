'use client';

import { DesktopIcon, DeviceMobileIcon } from '@phosphor-icons/react/ssr';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useFormatter, useNow, useTranslations } from 'next-intl';
import { useState } from 'react';
import { ErreurChargement } from '@/components/commun/ErreurChargement';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton } from '@/components/ui/Bouton';
import { Carte, LigneListe } from '@/components/ui/Carte';
import { SqueletteLignes } from '@/components/ui/Etats';
import { Etiquette } from '@/components/ui/Etiquette';
import { Feuille } from '@/components/ui/Feuille';
import type { Espace } from '@/config/espaces';
import { useSessions } from '@/hooks/useDonnees';
import { useMessageErreur } from '@/hooks/useErreurs';
import { servicesSecurite } from '@/lib/api/services';

export function ListeSessions({ espace, titre }: { espace: Espace; titre: string }) {
  const t = useTranslations('securite.sessions');
  const profil = useTranslations('client.profil.securite');
  const messageErreur = useMessageErreur();
  const requetes = useQueryClient();
  const sessions = useSessions(espace);
  const [confirmation, setConfirmation] = useState(false);
  const services = servicesSecurite[espace];

  const fermeture = useMutation({
    mutationFn: async (idSession: string | null) => {
      if (idSession) await services.fermerSession(idSession);
      else await services.fermerAutresSessions();
    },
    onSuccess: () => setConfirmation(false),
    onSettled: () => requetes.invalidateQueries({ queryKey: ['sessions', espace] }),
  });
  const nombre = sessions.data?.length ?? 0;

  return (
    <Carte>
      <div className="mb-2 flex min-h-12 items-center justify-between gap-4">
        <h2 className="text-h3">{titre}</h2>
        {nombre > 1 && (
          <button
            type="button"
            onClick={() => setConfirmation(true)}
            className="min-h-12 text-label text-danger"
          >
            {t('toutFermer')}
          </button>
        )}
      </div>
      {fermeture.error && <Bandeau ton="erreur">{messageErreur(fermeture.error)}</Bandeau>}
      {sessions.isPending && <SqueletteLignes nombre={2} />}
      {sessions.error && <ErreurChargement erreur={sessions.error} surNouvelEssai={sessions.refetch} />}
      {sessions.data && (
        <ul>
          {sessions.data.map((session) => (
            <LigneListe
              key={session.idSession}
              visuel={<Visuel plateforme={session.plateforme} />}
              titre={session.nomAppareil}
              detail={<Activite {...session} />}
              fin={
                session.estCourante ? (
                  <Etiquette ton="success">{t('active')}</Etiquette>
                ) : (
                  <Bouton
                    variante="secondaire"
                    taille="compact"
                    aria-label={t('fermerNom', { appareil: session.nomAppareil })}
                    chargement={fermeture.isPending && fermeture.variables === session.idSession}
                    onClick={() => fermeture.mutate(session.idSession)}
                  >
                    {t('fermer')}
                  </Bouton>
                )
              }
            />
          ))}
        </ul>
      )}
      <Feuille ouverte={confirmation} surFermeture={() => setConfirmation(false)} titre={t('toutFermer')}>
        <p className="mb-5 text-body text-text-2">{profil('toutFermerTexte')}</p>
        <Bouton
          variante="danger"
          className="w-full"
          chargement={fermeture.isPending}
          onClick={() => fermeture.mutate(null)}
        >
          {t('toutFermer')}
        </Bouton>
      </Feuille>
    </Carte>
  );
}

function Visuel({ plateforme }: { plateforme: string }) {
  const Icone = plateforme === 'android' || plateforme === 'ios' ? DeviceMobileIcon : DesktopIcon;
  return (
    <span className="grid size-10 shrink-0 place-items-center rounded-sm bg-surface-2">
      <Icone className="size-5 text-text-2" aria-hidden />
    </span>
  );
}

function Activite({ estCourante, dateDerniereActivite }: { estCourante: boolean; dateDerniereActivite: string }) {
  const t = useTranslations('securite.sessions');
  const format = useFormatter();
  const maintenant = useNow();
  if (estCourante) return t('courante');
  const date = new Date(dateDerniereActivite);
  // L'horloge du poste peut retarder de quelques secondes sur celle de l'API.
  return maintenant.getTime() - date.getTime() < 60_000 ? t('maintenant') : format.relativeTime(date, maintenant);
}
