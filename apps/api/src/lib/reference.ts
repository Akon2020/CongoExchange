import { randomInt } from 'node:crypto';

const ESSAIS = 20;

/** Référence publique libre, tirée au hasard : elle ne dit rien du volume. Elle s'allonge si les courtes sont prises. */
export async function tirerReference(
  prefixe: string,
  longueurMinimale: number,
  estPrise: (reference: string) => Promise<boolean>,
): Promise<string> {
  for (let essai = 0; essai < ESSAIS; essai += 1) {
    const longueur = longueurMinimale + Math.floor(essai / 4);
    const reference = `${prefixe}-${randomInt(10 ** (longueur - 1), 10 ** longueur)}`;
    if (!(await estPrise(reference))) return reference;
  }
  throw new Error(`Aucune référence libre pour ${prefixe}`);
}
