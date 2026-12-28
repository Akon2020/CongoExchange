'use client';

import { CheckCircleIcon, ProhibitIcon } from '@phosphor-icons/react/ssr';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useFormatter, useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { LienRetour } from '@/components/admin/LienRetour';
import { useDateCourte } from '@/components/client/operations/textes';
import { ErreurChargement } from '@/components/commun/ErreurChargement';
import { FormulaireMotif } from '@/components/configuration/EcranReglages';
import { ETATS_IDENTITE } from '@/components/identite/textes';
import { Avatar } from '@/components/ui/Avatar';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton } from '@/components/ui/Bouton';
import { Carte } from '@/components/ui/Carte';
import { SqueletteLignes } from '@/components/ui/Etats';
import { Etiquette } from '@/components/ui/Etiquette';
import { Feuille } from '@/components/ui/Feuille';
import { LigneDetail } from '@/components/ui/LigneDetail';
import { Onglets } from '@/components/ui/Onglets';
import { CLE_CLIENTS, useClient } from '@/hooks/useClients';
import { useNomPays, usePermissions } from '@/hooks/useDonnees';
import { useMessageErreur } from '@/hooks/useErreurs';
import { Link } from '@/i18n/navigation';
import { api, lire } from '@/lib/api/navigateur';
import type { FicheClient as Fiche } from '@/lib/api/services';
import { formaterMontant, formaterQuantite } from '@/lib/format';
import { lienClient, TONS_COMPTE } from './ListeClients';
import { NotesClient } from './NotesClient';
import { ConnexionsClient, IdentiteClient, OperationsClient, SoldesClient } from './OngletsClient';

export function FicheClient({ idUtilisateur }: { idUtilisateur: string }) {
  const t = useTranslations('admin.clients');
  const { data, error, refetch } = useClient(idUtilisateur);
  return (
    <>
      <LienRetour href="/admin/clients/utilisateurs">{t('retour')}</LienRetour>
      {data ? (
        <Contenu client={data} />
      ) : (
        <Carte>
          {error ? <ErreurChargement erreur={error} surNouvelEssai={refetch} /> : <SqueletteLignes nombre={6} />}
        </Carte>
      )}
    </>
  );
}

function Contenu({ client }: { client: Fiche }) {
  const t = useTranslations('admin.clients');
  const { idUtilisateur } = client;
  return (
    <>
      <EnTete client={client} />
      <div className="grid items-start gap-4 tablette:gap-5 bureau:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)]">
        <Carte className="min-w-0">
          <Onglets
            libelle={t('onglets.libelle')}
            onglets={[
              {
                cle: 'operations',
                libelle: t('onglets.operations'),
                contenu: () => <OperationsClient idUtilisateur={idUtilisateur} />,
              },
              { cle: 'soldes', libelle: t('onglets.soldes'), contenu: () => <SoldesClient client={client} /> },
              { cle: 'identite', libelle: t('onglets.identite'), contenu: () => <IdentiteClient client={client} /> },
              {
                cle: 'connexions',
                libelle: t('onglets.connexions'),
                contenu: () => <ConnexionsClient idUtilisateur={idUtilisateur} />,
              },
            ]}
          />
        </Carte>
        <div className="flex min-w-0 flex-col gap-4 tablette:gap-5">
          <Synthese client={client} />
          <NotesClient idUtilisateur={idUtilisateur} />
        </div>
      </div>
    </>
  );
}

function EnTete({ client }: { client: Fiche }) {
  const t = useTranslations('admin.clients');
  const identite = useTranslations('client.identite.etats');
  const nomPays = useNomPays();
  const { agir } = usePermissions();
  const [annonce, setAnnonce] = useState<string>();
  const [ouverte, setOuverte] = useState(false);
  const nom = `${client.prenom} ${client.nom}`;
  const estSuspendu = client.statut === 'suspendu';
  const action = estSuspendu ? 'reactiver' : 'suspendre';

  return (
    <>
      {annonce && <Bandeau ton="succes">{annonce}</Bandeau>}
      {client.motifSuspension && (
        <Bandeau ton="attention">
          <span className="break-words">{t('motifSuspension', { motif: client.motifSuspension })}</span>
        </Bandeau>
      )}
      <Carte className="flex flex-wrap items-center gap-4">
        <Avatar nom={nom} taille="grand" neutre />
        <div className="min-w-0 flex-1 basis-56">
          <h2 className="text-h2 break-words">{nom}</h2>
          <p className="text-body-small text-text-2">
            {[client.emailMasque, client.telephoneMasque, nomPays(client.pays)].filter(Boolean).join(' · ')}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Etiquette {...ETATS_IDENTITE[client.etatIdentite]}>{identite(client.etatIdentite)}</Etiquette>
            <Etiquette ton={TONS_COMPTE[client.statut]}>{t(`comptes.${client.statut}`)}</Etiquette>
            {client.parrain && (
              <Link href={lienClient(client.parrain.idUtilisateur)} className="rounded-full">
                <Etiquette>{t('parrain', { nom: client.parrain.nom })}</Etiquette>
              </Link>
            )}
          </div>
        </div>
        {agir('clients.suspendre') && client.statut !== 'ferme' && (
          <Bouton
            variante={estSuspendu ? 'contour' : 'danger'}
            taille="compact"
            onClick={() => {
              setAnnonce(undefined);
              setOuverte(true);
            }}
          >
            {estSuspendu ? (
              <CheckCircleIcon className="size-5" weight="bold" aria-hidden />
            ) : (
              <ProhibitIcon className="size-5" weight="bold" aria-hidden />
            )}
            {t(`actions.${action}`)}
          </Bouton>
        )}
      </Carte>
      <Feuille ouverte={ouverte} surFermeture={() => setOuverte(false)} titre={t(`actions.${action}`)}>
        {ouverte && (
          <ChangementStatut
            idUtilisateur={client.idUtilisateur}
            action={action}
            surFermeture={() => setOuverte(false)}
            surSucces={() => setAnnonce(t(`faites.${action}`, { nom }))}
          />
        )}
      </Feuille>
    </>
  );
}

interface PropsChangement {
  idUtilisateur: string;
  action: 'suspendre' | 'reactiver';
  surFermeture: () => void;
  surSucces: () => void;
}

function ChangementStatut({ idUtilisateur, action, surFermeture, surSucces }: PropsChangement) {
  const t = useTranslations('admin.clients');
  const messageErreur = useMessageErreur();
  const requetes = useQueryClient();
  const changement = useMutation({
    mutationFn: (motif: string) => {
      const options = { params: { path: { idUtilisateur } }, body: { motif } };
      return lire(
        action === 'suspendre'
          ? api.equipe.POST('/v1/clients/{idUtilisateur}/suspension', options)
          : api.equipe.POST('/v1/clients/{idUtilisateur}/reactivation', options),
      );
    },
    onSuccess: () => {
      surSucces();
      surFermeture();
      return requetes.invalidateQueries({ queryKey: CLE_CLIENTS });
    },
  });
  return (
    <FormulaireMotif
      action={t(`actions.${action}`)}
      libelle={t('motif')}
      danger={action === 'suspendre'}
      enCours={changement.isPending}
      erreur={changement.error ? messageErreur(changement.error) : undefined}
      surFermeture={surFermeture}
      surEnvoi={(motif) => changement.mutate(motif)}
    >
      <p className="text-body-small text-text-2">{t(`consequences.${action}`)}</p>
    </FormulaireMotif>
  );
}

function Synthese({ client }: { client: Fiche }) {
  const t = useTranslations('admin.clients');
  const langue = useLocale();
  const format = useFormatter();
  const dater = useDateCourte();
  const { gainsParrainage: gains, soldes } = client;
  return (
    <Carte>
      <h2 className="mb-2 text-h3">{t('synthese')}</h2>
      <dl>
        <LigneDetail libelle={t('inscription')}>
          {format.dateTime(new Date(client.dateInscription), { dateStyle: 'long' })}
        </LigneDetail>
        <LigneDetail libelle={t('derniereConnexion')}>
          <span className="first-letter:uppercase">
            {client.dateDerniereConnexion ? dater(client.dateDerniereConnexion) : t('jamais')}
          </span>
        </LigneDetail>
        <LigneDetail libelle={t('volumeTotal')}>{formaterMontant(client.volumeUsd, 'USD', langue)}</LigneDetail>
        {soldes.map(({ symbole, disponible }) => (
          <LigneDetail key={symbole} libelle={t('solde', { symbole })}>
            {formaterQuantite(disponible, langue)}&nbsp;{symbole}
          </LigneDetail>
        ))}
        <LigneDetail libelle={t('gains')}>{formaterMontant(gains.montant, gains.codeDevise, langue)}</LigneDetail>
      </dl>
    </Carte>
  );
}
