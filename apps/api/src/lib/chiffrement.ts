import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  hkdfSync,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto';
import type { z } from './zod';

const TAILLE_IV = 12;
const TAILLE_SCEAU = 16;

export const sha256 = (valeur: string): string => createHash('sha256').update(valeur).digest('hex');

export const jetonAleatoire = (): string => randomBytes(32).toString('base64url');

export function egales(a: string, b: string): boolean {
  const [gauche, droite] = [Buffer.from(a), Buffer.from(b)];
  return gauche.length === droite.length && timingSafeEqual(gauche, droite);
}

/** Chiffre (AES-256-GCM) et hache avec des clés dérivées de CLE_CHIFFREMENT, une par usage. */
export class Coffre {
  constructor(private readonly cleMaitre: Buffer) {}

  private cle(usage: string): Buffer {
    return Buffer.from(hkdfSync('sha256', this.cleMaitre, '', `congo-exchange/${usage}`, 32));
  }

  chiffrer(usage: string, clair: string | Buffer): Buffer {
    const iv = randomBytes(TAILLE_IV);
    const chiffreur = createCipheriv('aes-256-gcm', this.cle(usage), iv);
    const contenu = Buffer.concat([chiffreur.update(typeof clair === 'string' ? Buffer.from(clair) : clair), chiffreur.final()]);
    return Buffer.concat([iv, chiffreur.getAuthTag(), contenu]);
  }

  /** Lève une erreur si la donnée a été modifiée ou chiffrée pour un autre usage. */
  dechiffrerOctets(usage: string, donnee: Buffer): Buffer {
    const dechiffreur = createDecipheriv('aes-256-gcm', this.cle(usage), donnee.subarray(0, TAILLE_IV), {
      authTagLength: TAILLE_SCEAU,
    });
    dechiffreur.setAuthTag(donnee.subarray(TAILLE_IV, TAILLE_IV + TAILLE_SCEAU));
    const contenu = donnee.subarray(TAILLE_IV + TAILLE_SCEAU);
    return Buffer.concat([dechiffreur.update(contenu), dechiffreur.final()]);
  }

  dechiffrer(usage: string, donnee: Buffer): string {
    return this.dechiffrerOctets(usage, donnee).toString('utf8');
  }

  /** Empreinte à clé : un code court ne peut pas être retrouvé à partir de la base seule. */
  empreinte(usage: string, valeur: string): string {
    return createHmac('sha256', this.cle(usage)).update(valeur).digest('hex');
  }

  /** Jeton opaque et daté, que seul le serveur peut lire. */
  sceller(usage: string, contenu: object, dateExpiration: Date): string {
    const enveloppe = JSON.stringify({ contenu, expiration: dateExpiration.getTime() });
    return this.chiffrer(`jeton/${usage}`, enveloppe).toString('base64url');
  }

  /** Renvoie null si le jeton est illisible, expiré ou destiné à un autre usage. */
  ouvrir<T>(usage: string, jeton: string, schema: z.ZodType<T>): T | null {
    let enveloppe: { contenu: unknown; expiration: number };
    try {
      enveloppe = JSON.parse(
        this.dechiffrer(`jeton/${usage}`, Buffer.from(jeton, 'base64url')),
      ) as typeof enveloppe;
    } catch {
      return null;
    }
    return enveloppe.expiration > Date.now() ? schema.parse(enveloppe.contenu) : null;
  }
}
