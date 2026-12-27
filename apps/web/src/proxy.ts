import creerProxyLangues from 'next-intl/middleware';
import { routing } from './i18n/routing';

export default creerProxyLangues(routing);

export const config = {
  matcher: '/((?!api|_next|.*\\..*).*)',
};
