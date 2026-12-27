import { ID_CONTENU } from '@/components/commun/EvitementContenu';
import { EnTetePublic } from '@/components/public/EnTetePublic';
import { PiedPublic } from '@/components/public/PiedPublic';

export default function GabaritPublic({ children }: LayoutProps<'/[locale]'>) {
  return (
    <div className="relative flex min-h-dvh flex-col">
      <EnTetePublic />
      <main id={ID_CONTENU} className="flex-1">
        {children}
      </main>
      <PiedPublic />
    </div>
  );
}
