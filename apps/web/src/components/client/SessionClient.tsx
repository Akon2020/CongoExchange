'use client';

import { GardeSession } from '@/components/session/GardeSession';
import { useParametreNombre } from '@/hooks/useDonnees';

export function SessionClient() {
  return <GardeSession espace="client" minutes={useParametreNombre('sessions.inactiviteClientMinutes')} />;
}
