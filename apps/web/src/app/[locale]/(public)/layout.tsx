import { BandeauMaintenance } from '@/components/commun/BandeauMaintenance';
import { ID_CONTENU } from '@/components/commun/EvitementContenu';
import { EnTetePublic } from '@/components/public/EnTetePublic';
import { PiedPublic } from '@/components/public/PiedPublic';
import { FournisseurRequetes } from '@/components/session/FournisseurRequetes';

export default function GabaritPublic({ children }: LayoutProps<'/[locale]'>) {
  return (
    <div className="flex min-h-dvh flex-col">
      <FournisseurRequetes>
        <BandeauMaintenance />
      </FournisseurRequetes>
      <div className="relative flex flex-1 flex-col">
        <EnTetePublic />
        <main id={ID_CONTENU} className="flex-1">
          {children}
        </main>
        <PiedPublic />
      </div>
    </div>
  );
}
