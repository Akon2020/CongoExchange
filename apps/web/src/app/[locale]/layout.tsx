import type { Metadata, Viewport } from 'next';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale, getTranslations } from 'next-intl/server';
import { ThemeProvider } from 'next-themes';
import { Figtree } from 'next/font/google';
import { EvitementContenu } from '@/components/commun/EvitementContenu';
import { env } from '@/config/env';
import { routing } from '@/i18n/routing';
import '@/styles/global.css';

const figtree = Figtree({ subsets: ['latin', 'latin-ext'], variable: '--font-figtree' });

export const viewport: Viewport = {
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f4f6fa' },
    { media: '(prefers-color-scheme: dark)', color: '#070d1d' },
  ],
};

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('metadonnees');
  const marque = (await getTranslations('commun'))('marque');
  return {
    metadataBase: new URL(env.urlSite),
    title: { default: t('titre'), template: `%s · ${marque}` },
    description: t('description'),
  };
}

export default async function GabaritRacine({ children }: LayoutProps<'/[locale]'>) {
  return (
    <html lang={await getLocale()} className={figtree.variable} suppressHydrationWarning>
      <body className="font-sans text-body antialiased">
        <ThemeProvider attribute="data-theme" disableTransitionOnChange>
          <NextIntlClientProvider>
            <EvitementContenu />
            {children}
          </NextIntlClientProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
