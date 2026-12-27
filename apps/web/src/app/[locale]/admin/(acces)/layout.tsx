import type { Metadata } from 'next';
import { FournisseurRequetes } from '@/components/session/FournisseurRequetes';

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function GabaritAcces({ children }: LayoutProps<'/[locale]/admin'>) {
  return <FournisseurRequetes>{children}</FournisseurRequetes>;
}
