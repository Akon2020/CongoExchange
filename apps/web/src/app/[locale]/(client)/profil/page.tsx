import type { Metadata } from 'next';
import { useTranslations } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { EnTeteClient } from '@/components/client/EnTeteClient';
import { ComptesMobileMoney } from '@/components/client/mobileMoney/ComptesMobileMoney';
import { CadreProfil } from '@/components/client/profil/CadreProfil';
import { Informations } from '@/components/client/profil/Informations';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('client.navigation');
  return { title: t('profil') };
}

export default function PageProfil() {
  const t = useTranslations('client.navigation');
  return (
    <>
      <EnTeteClient titre={t('profil')} />
      <CadreProfil>
        <Informations />
        <ComptesMobileMoney />
      </CadreProfil>
    </>
  );
}
