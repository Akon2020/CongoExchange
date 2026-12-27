'use client';

import { ErreurChargement } from '@/components/commun/ErreurChargement';
import { ParcoursTotp } from '@/components/securite/ParcoursTotp';
import { SqueletteLignes } from '@/components/ui/Etats';
import { useClePassage } from '@/hooks/useClePassage';
import { useSecuriteCompte } from '@/hooks/useDonnees';

export function ActivationApplication() {
  const cle = useClePassage();
  const { data, error, refetch } = useSecuriteCompte();
  if (error) return <ErreurChargement erreur={error} surNouvelEssai={refetch} />;
  if (!data) return <SqueletteLignes />;
  return (
    <ParcoursTotp key={cle} espace="client" estActive={data.dateActivationTotp !== null} retour="/profil/securite" />
  );
}
