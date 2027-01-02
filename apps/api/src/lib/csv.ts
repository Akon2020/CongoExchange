const SEPARATEURS = [';', ',', '\t'] as const;

/** Le séparateur est celui que l'en-tête contient le plus souvent. */
function trouverSeparateur(texte: string): string {
  const [entete = ''] = texte.split('\n', 1);
  const compter = (separateur: string) => entete.split(separateur).length;
  return [...SEPARATEURS].sort((a, b) => compter(b) - compter(a))[0] ?? ';';
}

/** Lit un fichier CSV : guillemets doublés, retours à la ligne dans un champ, marque d'ordre des octets. */
export function lireCsv(contenu: string): string[][] {
  const texte = contenu.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const separateur = trouverSeparateur(texte);
  const lignes: string[][] = [];
  let ligne: string[] = [];
  let champ = '';
  let estCite = false;
  const finirChamp = () => {
    ligne.push(champ.trim());
    champ = '';
  };
  const finirLigne = () => {
    finirChamp();
    lignes.push(ligne);
    ligne = [];
  };
  for (let i = 0; i < texte.length; i += 1) {
    const caractere = texte.charAt(i);
    if (estCite) {
      if (caractere !== '"') champ += caractere;
      else if (texte.charAt(i + 1) === '"') {
        champ += '"';
        i += 1;
      } else estCite = false;
    } else if (caractere === '"' && champ.trim() === '') {
      champ = '';
      estCite = true;
    } else if (caractere === separateur) finirChamp();
    else if (caractere === '\n') finirLigne();
    else champ += caractere;
  }
  if (champ !== '' || ligne.length > 0) finirLigne();
  return lignes.filter((champs) => champs.some((valeur) => valeur !== ''));
}

/** Un tableur exécute un texte qui commence par un de ces signes : une apostrophe l'en empêche. */
const neutraliser = (valeur: string) =>
  /^[=+\-@\t\r]/.test(valeur) && !/^-?\d+([.,]\d+)?$/.test(valeur) ? `'${valeur}` : valeur;

/** Écrit un CSV lisible par un tableur en français : points-virgules et marque d'ordre des octets. */
export function ecrireCsv(lignes: (string | number | null)[][]): string {
  const ecrire = (valeur: string | number | null) => {
    const texte = neutraliser(String(valeur ?? ''));
    return /[";\n\r]/.test(texte) ? `"${texte.replace(/"/g, '""')}"` : texte;
  };
  return `\uFEFF${lignes.map((ligne) => ligne.map(ecrire).join(';')).join('\r\n')}\r\n`;
}
