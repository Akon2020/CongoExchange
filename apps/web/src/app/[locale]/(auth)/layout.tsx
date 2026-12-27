import type { Metadata } from 'next';
import { BandeauMaintenance } from '@/components/commun/BandeauMaintenance';
import { FournisseurRequetes } from '@/components/session/FournisseurRequetes';

export const metadata: Metadata = { robots: { index: false } };

export default function GabaritAuthentification({ children }: LayoutProps<'/[locale]'>) {
  return (
    <FournisseurRequetes>
      <BandeauMaintenance />
      {children}
    </FournisseurRequetes>
  );
}
