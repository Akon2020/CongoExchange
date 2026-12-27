import type { Request } from 'express';
import { nommerNavigateur } from './appareil';
import { ErreurMetier } from './erreurs';
import { z } from './zod';

export type Plateforme = 'web' | 'android' | 'ios' | 'backoffice';

export interface InfosRequete {
  idRequete: string;
  adresseIp: string;
  plateforme: Plateforme;
  nomAppareil: string;
  versionApplication: string | null;
  /** Identifiant aléatoire gardé par l'appareil : cookie sur le web, stockage sécurisé sur mobile. */
  identifiantAppareil: string | null;
}

export const COOKIE_APPAREIL = 'ce_appareil';

const schemaEntetes = z.object({
  plateforme: z.enum(['web', 'android', 'ios', 'backoffice']).default('web'),
  nomAppareil: z.string().trim().min(1).max(120).optional(),
  version: z
    .string()
    .regex(/^[\w.+-]{1,20}$/)
    .optional(),
  appareil: z
    .string()
    .regex(/^[\w-]{32,64}$/)
    .optional(),
});

export const estMobile = (plateforme: Plateforme) => plateforme === 'android' || plateforme === 'ios';

export function lireCookie(req: Request, nom: string): string | undefined {
  const valeur = (req.cookies as Record<string, unknown> | undefined)?.[nom];
  return typeof valeur === 'string' && valeur !== '' ? valeur : undefined;
}

export function lireInfosRequete(req: Request): InfosRequete {
  const lecture = schemaEntetes.safeParse({
    plateforme: req.get('X-Platform'),
    nomAppareil: req.get('X-Device-Name'),
    version: req.get('X-App-Version'),
    appareil: req.get('X-Device-Id') ?? lireCookie(req, COOKIE_APPAREIL),
  });
  if (!lecture.success) {
    throw new ErreurMetier(400, 'ENTETES_INVALIDES', "Les en-têtes de l'application sont invalides.");
  }
  const { plateforme, nomAppareil, version, appareil } = lecture.data;
  return {
    idRequete: req.idRequete,
    adresseIp: (req.ip ?? '').replace(/^::ffff:/, ''),
    plateforme,
    nomAppareil: (estMobile(plateforme) && nomAppareil) || nommerNavigateur(req.get('User-Agent') ?? ''),
    versionApplication: version ?? null,
    identifiantAppareil: appareil ?? null,
  };
}
