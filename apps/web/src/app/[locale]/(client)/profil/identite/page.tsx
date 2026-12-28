import type { Metadata } from 'next';
import { useTranslations } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { EnTeteClient } from '@/components/client/EnTeteClient';
import { CadreProfil } from '@/components/client/profil/CadreProfil';
import { VerificationIdentite } from '@/components/client/identite/VerificationIdentite';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('client.identite');
  return { title: t('titre') };
}

export default function PageIdentite() {
  const t = useTranslations('client.identite');
  return (
    <>
      <EnTeteClient titre={t('titre')} />
      <CadreProfil>
        <VerificationIdentite />
      </CadreProfil>
    </>
  );
}
