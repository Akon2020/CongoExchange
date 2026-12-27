import { hash, verify } from '@node-rs/argon2';

export const LONGUEUR_MAXIMALE = 128;

export interface ReglesMotDePasse {
  longueurMinimale: number;
  caractereSpecial: boolean;
}

/** Argon2id, avec les coûts recommandés par l'OWASP (19 Mio, 2 passes). */
export const hacherMotDePasse = (motDePasse: string): Promise<string> =>
  hash(motDePasse, { memoryCost: 19_456, timeCost: 2, parallelism: 1 });

let leurre: Promise<string> | undefined;

/** Sans compte, la vérification porte sur un leurre : la durée de réponse ne révèle rien. */
export async function verifierMotDePasse(empreinte: string | null | undefined, motDePasse: string) {
  leurre ??= hacherMotDePasse('leurre');
  const correct = await verify(empreinte ?? (await leurre), motDePasse);
  return correct && empreinte != null;
}

export function manquesMotDePasse(motDePasse: string, regles: ReglesMotDePasse): string[] {
  const manques: string[] = [];
  if ([...motDePasse].length < regles.longueurMinimale) {
    manques.push(`${regles.longueurMinimale} caractères minimum`);
  }
  if (!/\p{Lu}/u.test(motDePasse) || !/\p{Ll}/u.test(motDePasse)) {
    manques.push('Une majuscule et une minuscule');
  }
  if (!/\d/.test(motDePasse)) manques.push('Un chiffre');
  if (regles.caractereSpecial && !/[^\p{L}\d\s]/u.test(motDePasse)) manques.push('Un caractère spécial');
  return manques;
}
