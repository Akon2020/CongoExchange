import type { Metadata } from 'next';
import { useTranslations } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { EnTeteAdmin } from '@/components/admin/EnTeteAdmin';
import { EnConstruction } from '@/components/commun/EnConstruction';
import { ID_CONTENU } from '@/components/commun/EvitementContenu';
import { Carte } from '@/components/ui/Carte';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('admin.navigation');
  return { title: t('tableauDeBord') };
}

export default function PagePilotage() {
  const t = useTranslations('admin.navigation');
  return (
    <>
      <EnTeteAdmin titre={t('tableauDeBord')} />
      <main id={ID_CONTENU} className="px-5 pt-1 tablette:p-6 bureau:px-8 bureau:py-7">
        <Carte>
          <EnConstruction />
        </Carte>
      </main>
    </>
  );
}
