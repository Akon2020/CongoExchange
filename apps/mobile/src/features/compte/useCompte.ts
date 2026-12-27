import { useQuery } from '@tanstack/react-query';
import { api, lire } from '@/services/api/client';

export function useCompte() {
  return useQuery({ queryKey: ['compte'], queryFn: () => lire(api.GET('/v1/compte')) });
}
