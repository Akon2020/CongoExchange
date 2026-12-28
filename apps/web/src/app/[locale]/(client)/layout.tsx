import type { Metadata } from 'next';
import { Suspense } from 'react';
import { BarreBas } from '@/components/client/BarreBas';
import { BarreLaterale } from '@/components/client/BarreLaterale';
import { SessionClient } from '@/components/client/SessionClient';
import { BandeauMaintenance } from '@/components/commun/BandeauMaintenance';
import { FournisseurRequetes } from '@/components/session/FournisseurRequetes';

export const metadata: Metadata = { robots: { index: false } };

export default function GabaritClient({ children }: LayoutProps<'/[locale]'>) {
  return (
    <FournisseurRequetes>
      {/* L'adresse d'une page dynamique n'est connue qu'à la requête. */}
      <Suspense>
        <BarreLaterale />
      </Suspense>
      <div className="pb-30 tablette:pb-8 tablette:pl-20 bureau:pl-64">
        <BandeauMaintenance />
        {children}
      </div>
      <Suspense>
        <BarreBas />
      </Suspense>
      <SessionClient />
    </FournisseurRequetes>
  );
}
