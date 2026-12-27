import type { Metadata } from 'next';
import { Suspense } from 'react';
import { NavigationAdmin } from '@/components/admin/NavigationAdmin';
import { SessionEquipe } from '@/components/admin/SessionEquipe';
import { FournisseurRequetes } from '@/components/session/FournisseurRequetes';

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function GabaritAdmin({ children }: LayoutProps<'/[locale]/admin'>) {
  return (
    <FournisseurRequetes>
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-19 flex-col overflow-y-auto bg-hero-gradient-3 text-on-brand tablette:flex bureau:w-66">
        {/* L'adresse d'une page dynamique n'est connue qu'à la requête. */}
        <Suspense>
          <NavigationAdmin reductible />
        </Suspense>
      </aside>
      <div className="pb-8 tablette:pl-19 bureau:pl-66">{children}</div>
      <SessionEquipe />
    </FournisseurRequetes>
  );
}
