'use client';

import { GardeSession } from '@/components/session/GardeSession';
import { useProfilMembre } from '@/hooks/useDonnees';

export function SessionEquipe() {
  return <GardeSession espace="equipe" minutes={useProfilMembre().data?.minutesInactivite} />;
}
