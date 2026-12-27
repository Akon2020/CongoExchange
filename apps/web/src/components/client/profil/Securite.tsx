'use client';

import type { Icon } from '@phosphor-icons/react';
import {
  DeviceMobileIcon,
  EnvelopeSimpleIcon,
  FingerprintIcon,
  KeyIcon,
  LockSimpleIcon,
  TimerIcon,
} from '@phosphor-icons/react/ssr';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';
import { ErreurChargement } from '@/components/commun/ErreurChargement';
import { ConfirmationIdentite } from '@/components/securite/ConfirmationIdentite';
import { DateMotDePasse } from '@/components/securite/DateMotDePasse';
import { ListeSessions } from '@/components/securite/ListeSessions';
import { ModificationMotDePasse } from '@/components/securite/ModificationMotDePasse';
import { RegenerationCodes } from '@/components/securite/RegenerationCodes';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton, LienBouton } from '@/components/ui/Bouton';
import { Carte, LigneListe } from '@/components/ui/Carte';
import { Bascule } from '@/components/ui/Controles';
import { SqueletteLignes } from '@/components/ui/Etats';
import { Feuille } from '@/components/ui/Feuille';
import { useSecuriteCompte } from '@/hooks/useDonnees';
import { useMessageErreur } from '@/hooks/useErreurs';
import { api, lire } from '@/lib/api/navigateur';

function Visuel({ icone: Icone }: { icone: Icon }) {
  return (
    <span className="grid size-10 shrink-0 place-items-center rounded-sm bg-surface-2">
      <Icone className="size-5 text-text-2" aria-hidden />
    </span>
  );
}

export function Securite() {
  const t = useTranslations('client.profil.securite');
  const commune = useTranslations('securite');
  const messageErreur = useMessageErreur();
  const requetes = useQueryClient();
  const securite = useSecuriteCompte();
  const [succes, setSucces] = useState<string>();
  const [desactivation, setDesactivation] = useState(false);

  const reglage = useMutation({
    mutationFn: (exigeCodeNouvelAppareil: boolean) =>
      lire(api.client.PATCH('/v1/compte/securite', { body: { exigeCodeNouvelAppareil } })),
    onSuccess: (donnees) => requetes.setQueryData(['securite', 'client'], donnees),
  });
  const { data } = securite;

  const ligne = (icone: Icon, titre: string, detail: ReactNode, fin: ReactNode) => (
    <LigneListe visuel={<Visuel icone={icone} />} titre={titre} detail={detail} fin={fin} />
  );

  return (
    <>
      {succes && <Bandeau ton="succes">{succes}</Bandeau>}
      {reglage.error && <Bandeau ton="erreur">{messageErreur(reglage.error)}</Bandeau>}
      <Carte>
        <h2 className="mb-2 text-h3">{t('titre')}</h2>
        {securite.isPending && <SqueletteLignes nombre={5} />}
        {securite.error && <ErreurChargement erreur={securite.error} surNouvelEssai={securite.refetch} />}
        {data && (
          <ul>
            {ligne(
              LockSimpleIcon,
              commune('motDePasse'),
              <DateMotDePasse date={data.dateModificationMotDePasse} />,
              <ModificationMotDePasse
                espace="client"
                surSucces={() => setSucces(commune('motDePasseModifie'))}
              />,
            )}
            {ligne(
              EnvelopeSimpleIcon,
              t('codeEmail'),
              t('codeEmailDetail'),
              <Bascule
                aria-label={t('codeEmail')}
                checked={reglage.isPending ? reglage.variables : data.exigeCodeNouvelAppareil}
                disabled={reglage.isPending}
                onChange={({ target }) => reglage.mutate(target.checked)}
              />,
            )}
            {ligne(
              DeviceMobileIcon,
              t('application'),
              data.dateActivationTotp ? t('applicationActive') : t('applicationInactive'),
              data.dateActivationTotp ? (
                <Bouton variante="danger" taille="compact" onClick={() => setDesactivation(true)}>
                  {t('desactiver')}
                </Bouton>
              ) : (
                <LienBouton href="/profil/securite/application" taille="compact">
                  {t('activer')}
                </LienBouton>
              ),
            )}
            {data.dateActivationTotp &&
              ligne(
                KeyIcon,
                t('codesSecours'),
                t('codesRestants', { restants: data.codesSecoursRestants, total: data.codesSecoursTotal }),
                <RegenerationCodes espace="client" />,
              )}
            {ligne(
              FingerprintIcon,
              t('biometrie'),
              t('biometrieDetail'),
              <Bascule aria-label={t('biometrie')} disabled />,
            )}
            {ligne(
              TimerIcon,
              t('deconnexion'),
              t('deconnexionDetail', { minutes: data.minutesInactivite }),
              <span className="text-body-small font-semibold">
                {t('minutes', { minutes: data.minutesInactivite })}
              </span>,
            )}
          </ul>
        )}
      </Carte>
      <ListeSessions espace="client" titre={t('appareils')} />
      <Feuille
        ouverte={desactivation}
        surFermeture={() => setDesactivation(false)}
        titre={t('titreDesactiver')}
      >
        {desactivation && (
          <ConfirmationIdentite
            avecCode
            danger
            texte={t('texteDesactiver')}
            libelleEnvoi={t('desactiver')}
            surConfirmation={async (body) => {
              await lire(api.client.POST('/v1/compte/totp/desactivation', { body }));
              setDesactivation(false);
              setSucces(t('applicationDesactivee'));
              await requetes.invalidateQueries({ queryKey: ['securite', 'client'] });
            }}
          />
        )}
      </Feuille>
    </>
  );
}
