import { createHash } from 'node:crypto';

const ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const PREFIXE_TRON = 0x41;
const TAILLE_TRON = 25;

const empreinte = (donnee: Buffer) => createHash('sha256').update(donnee).digest();

/** Adresse Tron en base58check : la somme de contrôle détecte une erreur de copie. */
function estAdresseTron(adresse: string): boolean {
  if (!/^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(adresse)) return false;
  let nombre = 0n;
  for (const caractere of adresse) nombre = nombre * 58n + BigInt(ALPHABET.indexOf(caractere));
  const octets = Buffer.from(nombre.toString(16).padStart(TAILLE_TRON * 2, '0'), 'hex');
  if (octets.length !== TAILLE_TRON || octets[0] !== PREFIXE_TRON) return false;
  const controle = empreinte(empreinte(octets.subarray(0, 21))).subarray(0, 4);
  return controle.equals(octets.subarray(21));
}

/** Contrôle la forme d'une adresse selon le code de son réseau. Un réseau inconnu n'a qu'un contrôle minimal. */
export function estAdresseValide(codeReseau: string, adresse: string): boolean {
  if (codeReseau === 'TRC20') return estAdresseTron(adresse);
  if (codeReseau === 'BEP20' || codeReseau === 'ERC20') return /^0x[0-9a-fA-F]{40}$/.test(adresse);
  return /^[A-Za-z0-9:_-]{20,128}$/.test(adresse);
}
