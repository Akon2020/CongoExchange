import { createHmac, randomBytes } from 'node:crypto';
import { egales } from './chiffrement';

// RFC 6238 avec les réglages communs aux applications d'authentification : SHA-1, 6 chiffres, 30 s.
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const DUREE_PAS_MS = 30_000;
/** Intervalles acceptés avant et après l'intervalle courant, pour les horloges décalées. */
const TOLERANCE = 1;

export function genererSecretTotp(): string {
  let bits = '';
  for (const octet of randomBytes(20)) bits += octet.toString(2).padStart(8, '0');
  return bits.replace(/.{5}/g, (groupe) => ALPHABET.charAt(parseInt(groupe, 2)));
}

function decoder(secret: string): Buffer {
  let bits = '';
  for (const lettre of secret) bits += ALPHABET.indexOf(lettre).toString(2).padStart(5, '0');
  return Buffer.from((bits.match(/.{8}/g) ?? []).map((octet) => parseInt(octet, 2)));
}

export function calculerTotp(secret: string, pas: number): string {
  const compteur = Buffer.alloc(8);
  compteur.writeBigUInt64BE(BigInt(pas));
  const condensat = createHmac('sha1', decoder(secret)).update(compteur).digest();
  const debut = condensat.readUInt8(condensat.length - 1) & 0x0f;
  return String((condensat.readUInt32BE(debut) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}

export const pasTotp = (date: Date): number => Math.floor(date.getTime() / DUREE_PAS_MS);

/** Renvoie l'intervalle du code, ou null. Un intervalle déjà utilisé est refusé. */
export function verifierTotp(
  secret: string,
  code: string,
  dernierPas: number | null,
  maintenant = new Date(),
): number | null {
  const courant = pasTotp(maintenant);
  for (let pas = courant - TOLERANCE; pas <= courant + TOLERANCE; pas += 1) {
    if (pas > (dernierPas ?? -1) && egales(calculerTotp(secret, pas), code)) return pas;
  }
  return null;
}

export function adresseTotp(secret: string, emetteur: string, compte: string): string {
  const parametres = new URLSearchParams({ secret, issuer: emetteur });
  // Certaines applications affichent le « + » tel quel : l'espace est codé %20.
  const requete = parametres.toString().replaceAll('+', '%20');
  return `otpauth://totp/${encodeURIComponent(emetteur)}:${encodeURIComponent(compte)}?${requete}`;
}
