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

/** Garde `decimales` décimales, au plus proche ou en coupant, sans passer par un nombre flottant. */
export function ajusterDecimal(valeur: string, decimales: number, mode: 'arrondi' | 'coupe' = 'arrondi'): string {
  const [entiers = '0', reste = ''] = valeur.replace('-', '').split('.');
  const chiffres = reste.padEnd(decimales + 1, '0');
  const monte = mode === 'arrondi' && Number(chiffres[decimales]) >= 5;
  const unites = BigInt(entiers + chiffres.slice(0, decimales)) + BigInt(monte ? 1 : 0);
  const texte = unites.toString().padStart(decimales + 1, '0');
  const rang = texte.length - decimales;
  const nombre = normaliserDecimal(`${texte.slice(0, rang)}.${texte.slice(rang)}`);
  return valeur.startsWith('-') && nombre !== '0' ? `-${nombre}` : nombre;
}

/** Prix d'une unité de crypto : plus il est petit, plus il montre de décimales. */
export function formaterPrix(valeur: string, symbole: string, langue: string): string {
  const prix = Number(valeur);
  const decimales = prix >= 1 ? 2 : prix >= 0.01 ? 4 : 8;
  return formaterMontant(ajusterDecimal(valeur, decimales), symbole, langue);
}

/** Quantité de crypto, coupée à 6 décimales : jamais plus que la quantité réelle, jamais zéro s'il en reste. */
export function formaterQuantite(valeur: string, langue: string): string {
  const coupee = ajusterDecimal(valeur, 6, 'coupe');
  return formaterDecimal(coupee === '0' ? valeur : coupee, langue, 2);
}

/** Montant et son unité : `52,50 USD`, `0,000552 BTC`. */
export const formaterAvecUnite = (valeur: string, unite: string, langue: string) =>
  `${formaterQuantite(valeur, langue)}\u00a0${unite}`;

/** Compare deux nombres positifs reçus en chaîne, sans passer par un nombre flottant. */
export function estSuperieur(a: string, b: string): boolean {
  const [entiersA = '', resteA = ''] = normaliserDecimal(a).split('.');
  const [entiersB = '', resteB = ''] = normaliserDecimal(b).split('.');
  if (entiersA !== entiersB) {
    return entiersA.length === entiersB.length ? entiersA > entiersB : entiersA.length > entiersB.length;
  }
  return resteA > resteB;
}

/** Ajoute le signe plus aux nombres positifs. */
export const avecSigne = (nombre: string) => (nombre.startsWith('-') ? nombre : `+${nombre}`);

export const formaterVariation = (pourcentage: string, langue: string) =>
  avecSigne(formaterMontant(ajusterDecimal(pourcentage, 2), '%', langue));

/** Grand montant abrégé, pour un ordre de grandeur : `28,4 Md $`. */
export const abregerMontant = (valeur: string, symbole: string, langue: string) =>
  `${new Intl.NumberFormat(langue, { notation: 'compact', maximumFractionDigits: 1 }).format(Number(valeur))}\u00a0${symbole}`;

/** Numéro de téléphone lisible : `+243 99 000 0210`. */
export function formaterNumero(numero: string, indicatif: string): string {
  if (!numero.startsWith(indicatif)) return numero;
  const local = numero.slice(indicatif.length);
  return [indicatif, local.slice(0, -7), local.slice(-7, -4), local.slice(-4)].filter(Boolean).join(' ');
}

/** Garde un numéro masqué sur une seule ligne. */
export const insecable = (texte: string) => texte.replaceAll(' ', '\u00a0');

export const abregerAdresse = (adresse: string) =>
  adresse.length > 15 ? `${adresse.slice(0, 6)}…${adresse.slice(-6)}` : adresse;
