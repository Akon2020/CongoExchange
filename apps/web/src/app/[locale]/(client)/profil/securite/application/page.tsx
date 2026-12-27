import type { Metadata } from 'next';
import { useTranslations } from 'next-intl';
import { getTranslations } from 'next-intl/server';
import { EnTeteClient } from '@/components/client/EnTeteClient';
import { ActivationApplication } from '@/components/client/profil/ActivationApplication';
import { ID_CONTENU } from '@/components/commun/EvitementContenu';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('client.profil.totp');
  return { title: t('titre') };
}

export default function PageApplication() {
  const t = useTranslations('client.profil.totp');
  return (
    <>
      <EnTeteClient titre={t('titre')} />
      <main id={ID_CONTENU} className="px-5 pt-1 tablette:p-6 bureau:px-8 bureau:py-7">
        <ActivationApplication />
      </main>
    </>
  );
}
