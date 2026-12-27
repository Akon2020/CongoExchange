import { hasLocale } from 'next-intl';
import { getRequestConfig } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { locale as lireLangue } from 'next/root-params';
import { routing } from './routing';

export default getRequestConfig(async ({ locale }) => {
  const langue = locale ?? (await lireLangue());
  if (!hasLocale(routing.locales, langue)) notFound();

  const messages =
    langue === 'en' ? await import('../messages/en.json') : await import('../messages/fr.json');
  return { locale: langue, messages: messages.default, timeZone: 'Africa/Kinshasa' };
});
