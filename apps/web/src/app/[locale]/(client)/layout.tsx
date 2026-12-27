import type { Metadata } from 'next';
import { BarreBas } from '@/components/client/BarreBas';
import { BarreLaterale } from '@/components/client/BarreLaterale';

export const metadata: Metadata = { robots: { index: false } };

export default function GabaritClient({ children }: LayoutProps<'/[locale]'>) {
  return (
    <>
      <BarreLaterale />
      <div className="pb-30 tablette:pb-8 tablette:pl-20 bureau:pl-64">{children}</div>
      <BarreBas />
    </>
  );
}
