/** Durée courte, par exemple `00:42`. */
export function formaterDuree(secondes: number): string {
  const minutes = Math.floor(secondes / 60);
  return [minutes, secondes % 60].map((valeur) => String(valeur).padStart(2, '0')).join(':');
}

const ESPACE_FINE = '\u202f';
const SEPARATEURS: Record<string, { milliers: string; decimale: string }> = {
  fr: { milliers: ESPACE_FINE, decimale: ',' },
  en: { milliers: ',', decimale: '.' },
};
const separateurs = (langue: string) => SEPARATEURS[langue] ?? { milliers: ESPACE_FINE, decimale: ',' };

/** Écrit un nombre décimal sans zéros inutiles : deux écritures du même nombre deviennent égales. */
export function normaliserDecimal(valeur: string): string {
  const [entiers = '', decimales = ''] = valeur.split('.');
  const utiles = decimales.replace(/0+$/, '');
  return (entiers.replace(/^0+(?=\d)/, '') || '0') + (utiles && `.${utiles}`);
}

/**
 * Affiche un nombre décimal reçu en chaîne, sans passer par un nombre flottant et sans arrondir.
 * `decimales` : nombre de décimales toujours affichées.
 */
export function formaterDecimal(valeur: string, langue: string, decimales = 0): string {
  const { milliers, decimale } = separateurs(langue);
  const [entiers = '0', reste = ''] = normaliserDecimal(valeur).split('.');
  const fraction = reste.padEnd(decimales, '0');
  return entiers.replace(/\B(?=(\d{3})+$)/g, milliers) + (fraction && decimale + fraction);
}

/** Lit un nombre saisi (« 1 000,50 » ou « 1000.50 ») et le rend au format de l'API, ou `null`. */
export function analyserDecimal(saisie: string, langue: string): string | null {
  let texte = saisie.replace(/\s/g, '');
  if (langue === 'en' && /^\d{1,3}(,\d{3})+(\.\d*)?$/.test(texte)) texte = texte.replaceAll(',', '');
  if (langue !== 'en') texte = texte.replace(',', '.');
  return /^\d+(\.\d*)?$/.test(texte) ? normaliserDecimal(texte) : null;
}

/** Un montant et son symbole, toujours placé après : `44 822,00 $`. */
export const formaterMontant = (valeur: string, symbole: string, langue: string, decimales = 2) =>
  `${formaterDecimal(valeur, langue, decimales)}\u00a0${symbole}`;

/** Numéro de téléphone lisible : `+243 99 000 0210`. */
export function formaterNumero(numero: string, indicatif: string): string {
  if (!numero.startsWith(indicatif)) return numero;
  const local = numero.slice(indicatif.length);
  return [indicatif, local.slice(0, -7), local.slice(-7, -4), local.slice(-4)].filter(Boolean).join(' ');
}

export const abregerAdresse = (adresse: string) =>
  adresse.length > 15 ? `${adresse.slice(0, 6)}…${adresse.slice(-6)}` : adresse;
