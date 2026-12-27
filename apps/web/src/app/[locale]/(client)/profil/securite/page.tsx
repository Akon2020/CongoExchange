import type { Metadata } from 'next';
import { useTranslations } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { EnTeteClient } from '@/components/client/EnTeteClient';
import { CadreProfil } from '@/components/client/profil/CadreProfil';
import { Securite } from '@/components/client/profil/Securite';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('client.profil.sections');
  return { title: t('securite') };
}

export default function PageSecurite() {
  const t = useTranslations('client.profil.sections');
  return (
    <>
      <EnTeteClient titre={t('securite')} />
      <CadreProfil>
        <Securite />
      </CadreProfil>
    </>
  );
}
