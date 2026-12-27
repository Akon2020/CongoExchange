/** Un lien est actif sur sa page et sur ses sous-pages. */
export function estActif(chemin: string, href: string): boolean {
  return chemin === href || chemin.startsWith(`${href}/`);
}
