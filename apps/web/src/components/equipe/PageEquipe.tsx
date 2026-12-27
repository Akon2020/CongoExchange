'use client';

import { DotsThreeIcon, UserPlusIcon } from '@phosphor-icons/react/ssr';
import { useQuery } from '@tanstack/react-query';
import { useFormatter, useNow, useTranslations } from 'next-intl';
import { useState } from 'react';
import { ErreurChargement } from '@/components/commun/ErreurChargement';
import { Avatar } from '@/components/ui/Avatar';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton } from '@/components/ui/Bouton';
import { Carte } from '@/components/ui/Carte';
import { SqueletteLignes } from '@/components/ui/Etats';
import { Etiquette, type TonEtiquette } from '@/components/ui/Etiquette';
import { usePermissions, useProfilMembre } from '@/hooks/useDonnees';
import { api, lire } from '@/lib/api/navigateur';
import type { Membre } from '@/lib/api/services';
import { GestionMembre } from './GestionMembre';
import { Invitation } from './Invitation';
import { InvitationsEnAttente } from './InvitationsEnAttente';
import { MatriceRoles } from './MatriceRoles';

const TONS_STATUT: Record<Membre['statut'], TonEtiquette> = {
  invite: 'info',
  actif: 'success',
  suspendu: 'warning',
  desactive: 'muted',
};

export interface Annonce {
  ton: 'succes' | 'attention';
  texte: string;
}

export function PageEquipe() {
  const t = useTranslations('admin.equipe');
  const { agir } = usePermissions();
  const membres = useQuery({
    queryKey: ['equipe', 'membres'],
    queryFn: () => lire(api.equipe.GET('/v1/equipe/membres')),
  });
  const roles = useQuery({
    queryKey: ['equipe', 'roles'],
    queryFn: () => lire(api.equipe.GET('/v1/equipe/roles')),
    staleTime: 10 * 60_000,
  });
  const [annonce, setAnnonce] = useState<Annonce>();
  const [invitation, setInvitation] = useState(false);
  const [gere, setGere] = useState<Membre | null>(null);
  const peutGerer = agir('equipe.gerer');
  const liste = membres.data?.donnees;

  return (
    <>
      {annonce && <Bandeau ton={annonce.ton}>{annonce.texte}</Bandeau>}
      <Carte>
        <div className="mb-3 flex items-center justify-between gap-4">
          <h2 className="text-h3">{liste ? t('membres', { nombre: liste.length }) : t('colonnes.membre')}</h2>
          {peutGerer && (
            <Bouton taille="compact" onClick={() => setInvitation(true)} disabled={!roles.data}>
              <UserPlusIcon className="size-4.5" weight="bold" aria-hidden />
              {t('inviter')}
            </Bouton>
          )}
        </div>
        {membres.isPending && <SqueletteLignes nombre={5} />}
        {membres.error && <ErreurChargement erreur={membres.error} surNouvelEssai={membres.refetch} />}
        {liste && <TableauMembres membres={liste} surGestion={peutGerer ? setGere : undefined} />}
      </Carte>
      {peutGerer && <InvitationsEnAttente surAnnonce={setAnnonce} />}
      <Carte>
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 className="text-h3">{t('matrice')}</h2>
          <p className="text-caption text-text-3">{t('matriceNote')}</p>
        </div>
        {roles.isPending && <SqueletteLignes />}
        {roles.error && <ErreurChargement erreur={roles.error} surNouvelEssai={roles.refetch} />}
        {roles.data && <MatriceRoles {...roles.data} />}
      </Carte>
      {roles.data && peutGerer && (
        <>
          <Invitation
            roles={roles.data.roles}
            ouverte={invitation}
            surFermeture={() => setInvitation(false)}
            surAnnonce={setAnnonce}
          />
          <GestionMembre
            roles={roles.data.roles}
            membre={gere}
            surFermeture={() => setGere(null)}
            surAnnonce={setAnnonce}
          />
        </>
      )}
    </>
  );
}

interface PropsTableau {
  membres: Membre[];
  surGestion?: (membre: Membre) => void;
}

function TableauMembres({ membres, surGestion }: PropsTableau) {
  const t = useTranslations('admin.equipe');
  const format = useFormatter();
  const maintenant = useNow();
  const moi = useProfilMembre().data?.idMembre;
  const activite = ({ dateDerniereActivite: date }: Membre) =>
    date ? format.relativeTime(new Date(date), maintenant) : t('jamais');

  const bouton = (membre: Membre) =>
    surGestion &&
    membre.idMembre !== moi &&
    membre.statut !== 'desactive' && (
      <button
        type="button"
        onClick={() => surGestion(membre)}
        aria-label={t('gerer', { nom: membre.nomComplet })}
        className="grid size-12 place-items-center rounded-full text-text-2 hover:bg-surface-2 bureau:size-10"
      >
        <DotsThreeIcon className="size-6" weight="bold" aria-hidden />
      </button>
    );
  const identite = (membre: Membre) => (
    <div className="flex min-w-0 items-center gap-3">
      <Avatar nom={membre.nomComplet} neutre={membre.idMembre !== moi} />
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-2 text-body-small font-semibold">
          {membre.nomComplet}
          {membre.idMembre === moi && <span className="text-caption text-text-3">({t('vous')})</span>}
          {membre.statut !== 'actif' && (
            <Etiquette ton={TONS_STATUT[membre.statut]}>{t(`statuts.${membre.statut}`)}</Etiquette>
          )}
        </p>
        <p className="truncate text-caption font-normal text-text-3">{membre.emailMasque}</p>
      </div>
    </div>
  );

  return (
    <>
      <ul className="tablette:hidden">
        {membres.map((membre) => (
          <li
            key={membre.idMembre}
            className="flex items-center gap-2 border-b border-divider py-3 last:border-b-0"
          >
            <div className="min-w-0 flex-1">
              {identite(membre)}
              <p className="mt-1.5 pl-13 text-caption text-text-2">
                {membre.nomRole} · {activite(membre)}
              </p>
            </div>
            {bouton(membre)}
          </li>
        ))}
      </ul>
      <table className="hidden w-full text-left tablette:table">
        <thead>
          <tr className="border-b border-divider text-overline text-text-3 uppercase">
            <th className="py-2.5 pr-4">{t('colonnes.membre')}</th>
            <th className="py-2.5 pr-4">{t('colonnes.role')}</th>
            <th className="hidden py-2.5 pr-4 bureau:table-cell">{t('colonnes.totp')}</th>
            <th className="py-2.5 pr-4">{t('colonnes.activite')}</th>
            <th className="w-12">
              <span className="sr-only">{t('colonnes.actions')}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {membres.map((membre) => (
            <tr key={membre.idMembre} className="border-b border-divider last:border-b-0">
              <td className="py-3 pr-4">{identite(membre)}</td>
              <td className="py-3 pr-4">
                <Etiquette ton={membre.codeRole === 'superAdministrateur' ? 'primary' : 'neutral'}>
                  {membre.nomRole}
                </Etiquette>
              </td>
              <td className="hidden py-3 pr-4 bureau:table-cell">
                <Etiquette ton={membre.doubleAuthentificationActive ? 'success' : 'warning'}>
                  {membre.doubleAuthentificationActive ? t('totpActive') : t('totpInactive')}
                </Etiquette>
              </td>
              <td className="py-3 pr-4 text-body-small text-text-2">{activite(membre)}</td>
              <td className="py-1">{bouton(membre)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
