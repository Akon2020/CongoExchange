'use client';

import type { Icon } from '@phosphor-icons/react';
import {
  CaretRightIcon,
  DeviceMobileSlashIcon,
  PauseCircleIcon,
  PlayCircleIcon,
  UserMinusIcon,
  UserSwitchIcon,
} from '@phosphor-icons/react/ssr';
import { useQueryClient } from '@tanstack/react-query';
import clsx from 'clsx';
import { useTranslations } from 'next-intl';
import { useState, type FormEvent } from 'react';
import { Bandeau } from '@/components/ui/Bandeau';
import { Bouton } from '@/components/ui/Bouton';
import { Champ } from '@/components/ui/Champ';
import { Feuille } from '@/components/ui/Feuille';
import { useMessageErreur } from '@/hooks/useErreurs';
import { api, lire } from '@/lib/api/navigateur';
import type { Membre, Roles } from '@/lib/api/services';
import { ChoixRole } from './ChoixRole';
import type { Annonce } from './PageEquipe';

type Action = 'role' | 'suspendre' | 'reactiver' | 'reinitialiserTotp' | 'desactiver';

const ICONES: Record<Action, Icon> = {
  role: UserSwitchIcon,
  suspendre: PauseCircleIcon,
  reactiver: PlayCircleIcon,
  reinitialiserTotp: DeviceMobileSlashIcon,
  desactiver: UserMinusIcon,
};
const SENSIBLES = new Set<Action>(['suspendre', 'desactiver']);

/** Actions que le statut du membre permet, comme dans l'API. */
function actionsPossibles({ statut, doubleAuthentificationActive }: Membre): Action[] {
  return [
    'role',
    ...(statut === 'actif' ? (['suspendre'] as const) : []),
    ...(statut === 'suspendu' ? (['reactiver'] as const) : []),
    ...(doubleAuthentificationActive ? (['reinitialiserTotp'] as const) : []),
    'desactiver',
  ];
}

function executer(action: Action, idMembre: string, motif: string, codeRole: string) {
  const options = { params: { path: { idMembre } }, body: { motif } };
  switch (action) {
    case 'role':
      return lire(api.equipe.PATCH('/v1/equipe/membres/{idMembre}', { ...options, body: { codeRole, motif } }));
    case 'suspendre':
      return lire(api.equipe.POST('/v1/equipe/membres/{idMembre}/suspension', options));
    case 'reactiver':
      return lire(api.equipe.POST('/v1/equipe/membres/{idMembre}/reactivation', options));
    case 'reinitialiserTotp':
      return lire(api.equipe.POST('/v1/equipe/membres/{idMembre}/reinitialisation-totp', options));
    case 'desactiver':
      return lire(api.equipe.POST('/v1/equipe/membres/{idMembre}/desactivation', options));
  }
}

interface Props {
  roles: Roles['roles'];
  membre: Membre | null;
  surFermeture: () => void;
  surAnnonce: (annonce: Annonce) => void;
}

export function GestionMembre({ membre, surFermeture, ...props }: Props) {
  return (
    <Feuille ouverte={membre !== null} surFermeture={surFermeture} titre={membre?.nomComplet ?? ''}>
      {membre && <Contenu key={membre.idMembre} membre={membre} surFermeture={surFermeture} {...props} />}
    </Feuille>
  );
}

function Contenu({ roles, membre, surFermeture, surAnnonce }: Props & { membre: Membre }) {
  const t = useTranslations('admin.equipe');
  const commun = useTranslations('commun');
  const messageErreur = useMessageErreur();
  const requetes = useQueryClient();
  const [action, setAction] = useState<Action | null>(null);
  const [motif, setMotif] = useState('');
  const [codeRole, setCodeRole] = useState('');
  const [erreur, setErreur] = useState<string>();
  const [envoi, setEnvoi] = useState(false);

  if (!action) {
    return (
      <ul className="flex flex-col gap-1.5">
        {actionsPossibles(membre).map((possible) => {
          const Icone = ICONES[possible];
          return (
            <li key={possible}>
              <button
                type="button"
                onClick={() => setAction(possible)}
                className={clsx(
                  'flex min-h-14 w-full items-center gap-3 rounded-md px-3 text-left text-body-small font-semibold transition hover:bg-surface-2',
                  SENSIBLES.has(possible) && 'text-danger',
                )}
              >
                <Icone className="size-5.5 shrink-0" aria-hidden />
                <span className="flex-1">{t(`actions.${possible}`)}</span>
                <CaretRightIcon className="size-4 text-text-3" aria-hidden />
              </button>
            </li>
          );
        })}
      </ul>
    );
  }

  const confirmer = async (evenement: FormEvent) => {
    evenement.preventDefault();
    setEnvoi(true);
    setErreur(undefined);
    try {
      await executer(action, membre.idMembre, motif.trim(), codeRole);
      surAnnonce({ ton: 'succes', texte: t('modifie', { nom: membre.nomComplet }) });
      surFermeture();
      await requetes.invalidateQueries({ queryKey: ['equipe', 'membres'] });
    } catch (e) {
      setErreur(messageErreur(e));
      setEnvoi(false);
    }
  };

  return (
    <form onSubmit={(e) => void confirmer(e)} className="flex flex-col gap-4">
      <div>
        <h3 className="text-subtitle">{t(`actions.${action}`)}</h3>
        <p className="mt-1 text-body-small text-text-2">{t(`consequences.${action}`)}</p>
      </div>
      {erreur && <Bandeau ton="erreur">{erreur}</Bandeau>}
      {action === 'role' && (
        <ChoixRole
          name="codeRole"
          libelle={t('roleChoix')}
          roles={roles}
          exclu={membre.codeRole}
          onChange={({ target }) => setCodeRole(target.value)}
          required
        />
      )}
      <Champ
        libelle={t('motif')}
        placeholder={t('motifExemple')}
        value={motif}
        onChange={({ target }) => setMotif(target.value)}
        maxLength={255}
        required
      />
      <div className="grid grid-cols-2 gap-2.5">
        <Bouton variante="secondaire" onClick={() => setAction(null)}>
          {commun('annuler')}
        </Bouton>
        <Bouton
          type="submit"
          variante={SENSIBLES.has(action) ? 'danger' : 'principal'}
          chargement={envoi}
          disabled={motif.trim().length < 3 || (action === 'role' && !codeRole)}
        >
          {t('confirmer')}
        </Bouton>
      </div>
    </form>
  );
}
