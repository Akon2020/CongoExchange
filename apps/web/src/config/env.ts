const ENVIRONNEMENTS = ['local', 'preproduction', 'production'] as const;
export type Environnement = (typeof ENVIRONNEMENTS)[number];

function lireEnvironnement(valeur = 'local'): Environnement {
  const environnement = ENVIRONNEMENTS.find((nom) => nom === valeur);
  if (!environnement) {
    throw new Error(`NEXT_PUBLIC_ENVIRONNEMENT doit valoir ${ENVIRONNEMENTS.join(', ')}.`);
  }
  return environnement;
}

export const env = {
  environnement: lireEnvironnement(process.env.NEXT_PUBLIC_ENVIRONNEMENT),
  /** Adresse de l'API vue par le navigateur, figée au moment du build. */
  urlApi: process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000',
  urlSite: process.env.NEXT_PUBLIC_URL_SITE ?? 'http://localhost:3000',
};
