import type { CookieOptions, Response } from 'express';
import type { Env } from '../../config/env';
import { COOKIE_APPAREIL } from '../../lib/requete';
import type { JetonsSession } from './sessions.service';
import type { Titulaire } from './titulaire';

/** Noms distincts : un membre peut être connecté au site et au back-office dans le même navigateur. */
export const COOKIES = {
  client: { acces: 'ce_acces', rafraichissement: 'ce_rafraichissement' },
  equipe: { acces: 'ce_equipe_acces', rafraichissement: 'ce_equipe_rafraichissement' },
} as const;

const DUREE_APPAREIL_MS = 400 * 86_400_000;

export class CookiesSession {
  private readonly options: CookieOptions;

  constructor(env: Pick<Env, 'NODE_ENV' | 'COOKIES_DOMAINE'>) {
    this.options = {
      httpOnly: true,
      secure: env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      domain: env.COOKIES_DOMAINE,
    };
  }

  poser(res: Response, type: Titulaire['type'], jetons: JetonsSession): void {
    const noms = COOKIES[type];
    res.cookie(noms.acces, jetons.jetonAcces, { ...this.options, expires: jetons.dateExpirationAcces });
    res.cookie(noms.rafraichissement, jetons.jetonRafraichissement, {
      ...this.options,
      expires: jetons.dateExpirationSession,
    });
  }

  poserAppareil(res: Response, identifiant: string): void {
    res.cookie(COOKIE_APPAREIL, identifiant, { ...this.options, maxAge: DUREE_APPAREIL_MS });
  }

  effacer(res: Response, type: Titulaire['type']): void {
    for (const nom of Object.values(COOKIES[type])) res.clearCookie(nom, this.options);
  }
}
