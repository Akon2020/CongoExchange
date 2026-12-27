'use client';

import { ErreurChargement } from '@/components/commun/ErreurChargement';
import { ParcoursTotp } from '@/components/securite/ParcoursTotp';
import { SqueletteLignes } from '@/components/ui/Etats';
import { useClePassage } from '@/hooks/useClePassage';
import { useSecuriteMembre } from '@/hooks/useDonnees';

export function RemplacementApplication() {
  const cle = useClePassage();
  const { data, error, refetch } = useSecuriteMembre();
  if (error) return <ErreurChargement erreur={error} surNouvelEssai={refetch} />;
  if (!data) return <SqueletteLignes />;
  return (
    <ParcoursTotp key={cle} espace="equipe" estActive={data.dateActivationTotp !== null} retour="/admin/profil" />
  );
}
