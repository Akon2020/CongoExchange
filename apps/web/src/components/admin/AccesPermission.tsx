'use client';

import { LockKeyIcon } from '@phosphor-icons/react/ssr';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { ErreurChargement } from '@/components/commun/ErreurChargement';
import { Bandeau } from '@/components/ui/Bandeau';
import { LienBouton } from '@/components/ui/Bouton';
import { Carte } from '@/components/ui/Carte';
import { SqueletteLignes } from '@/components/ui/Etats';
import { Pastille } from '@/components/ui/Pastille';
import { useProfilMembre } from '@/hooks/useDonnees';

interface Props {
  permission: string;
  /** Permission complète qui rend la page modifiable ; sans elle, un bandeau annonce la lecture seule. */
  modification?: string;
  children: ReactNode;
}

/** Évite un écran inutile à un rôle sans accès. L'API vérifie de toute façon chaque demande. */
export function AccesPermission({ permission, modification, children }: Props) {
  const t = useTranslations('admin');
  const { data, error, refetch } = useProfilMembre();
  if (error) {
    return (
      <Carte>
        <ErreurChargement erreur={error} surNouvelEssai={refetch} />
      </Carte>
    );
  }
  if (!data) {
    return (
      <Carte>
        <SqueletteLignes />
      </Carte>
    );
  }
  if (!data.permissions[permission]) {
    return (
      <Carte className="flex flex-col items-center py-14 text-center">
        <Pastille icone={LockKeyIcon} ton="neutre" />
        <h2 className="mt-5 text-h2">{t('refus.titre')}</h2>
        <p className="mt-2 mb-6 max-w-md text-body text-text-2">{t('refus.texte', { role: data.role.nom })}</p>
        <LienBouton href="/admin" taille="compact">
          {t('refus.retour')}
        </LienBouton>
      </Carte>
    );
  }
  return (
    <div className="flex flex-col gap-4 tablette:gap-5">
      {modification && data.permissions[modification] !== 'complet' && (
        <Bandeau ton="neutre">{t('lectureSeule')}</Bandeau>
      )}
      {children}
    </div>
  );
}
