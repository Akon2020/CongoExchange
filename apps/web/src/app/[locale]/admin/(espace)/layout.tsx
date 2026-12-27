import type { Metadata } from 'next';
import { NavigationAdmin } from '@/components/admin/NavigationAdmin';

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function GabaritAdmin({ children }: LayoutProps<'/[locale]/admin'>) {
  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-19 flex-col overflow-y-auto bg-hero-gradient-3 text-on-brand tablette:flex bureau:w-66">
        <NavigationAdmin reductible />
      </aside>
      <div className="pb-8 tablette:pl-19 bureau:pl-66">{children}</div>
    </>
  );
}
