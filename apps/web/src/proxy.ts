import creerProxyLangues from 'next-intl/middleware';
import { NextResponse, type NextRequest } from 'next/server';
import { ESPACES, espaceProtege } from './config/espaces';
import { routing } from './i18n/routing';

const traiterLangue = creerProxyLangues(routing);
const PREFIXE_LANGUE = new RegExp(`^/(${routing.locales.join('|')})(?=/|$)`);

/**
 * Sans session, les pages privées renvoient vers la connexion. Ce contrôle évite un écran inutile :
 * l'API reste seule à décider, et ces pages ne contiennent aucune donnée.
 */
export default function proxy(requete: NextRequest) {
  const { pathname } = requete.nextUrl;
  const prefixe = PREFIXE_LANGUE.exec(pathname)?.[0] ?? '';
  const chemin = pathname.slice(prefixe.length) || '/';
  const espace = espaceProtege(chemin);
  if (!espace || requete.cookies.has(ESPACES[espace].cookieSession)) return traiterLangue(requete);

  const { connexion, accueil } = ESPACES[espace];
  const adresse = requete.nextUrl.clone();
  adresse.pathname = prefixe + connexion;
  adresse.search = chemin === accueil ? '' : `?${new URLSearchParams({ suite: chemin }).toString()}`;
  return NextResponse.redirect(adresse);
}

export const config = {
  matcher: '/((?!api|_next|.*\\..*).*)',
};
