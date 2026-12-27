import type { Metadata } from 'next';
import { FournisseurRequetes } from '@/components/session/FournisseurRequetes';

export const metadata: Metadata = { robots: { index: false } };

export default function GabaritAuthentification({ children }: LayoutProps<'/[locale]'>) {
  return <FournisseurRequetes>{children}</FournisseurRequetes>;
}
