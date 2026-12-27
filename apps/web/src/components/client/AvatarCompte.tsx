'use client';

import { UserIcon } from '@phosphor-icons/react/ssr';
import { Avatar } from '@/components/ui/Avatar';
import { useCompte } from '@/hooks/useDonnees';

export function AvatarCompte() {
  const { data } = useCompte();
  return data ? (
    <Avatar nom={`${data.prenom} ${data.nom}`} className="size-full" />
  ) : (
    <UserIcon className="size-5" weight="bold" aria-hidden />
  );
}
