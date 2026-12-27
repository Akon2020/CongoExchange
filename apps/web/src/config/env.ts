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
  urlSite: process.env.NEXT_PUBLIC_URL_SITE ?? 'http://localhost:3000',
};
