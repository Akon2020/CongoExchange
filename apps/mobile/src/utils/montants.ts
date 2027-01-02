import type { Langue } from '@/services/preferences';

// Les montants arrivent de l'API en chaînes décimales et s'affichent sans passer par un nombre flottant.

const SEPARATEURS: Record<Langue, { milliers: string; decimale: string }> = {
  fr: { milliers: '\u202f', decimale: ',' },
  en: { milliers: ',', decimale: '.' },
};

/** Écrit un nombre décimal sans zéros inutiles : deux écritures du même nombre deviennent égales. */
export function normaliserDecimal(valeur: string): string {
  const [entiers = '', decimales = ''] = valeur.split('.');
  const utiles = decimales.replace(/0+$/, '');
  return (entiers.replace(/^0+(?=\d)/, '') || '0') + (utiles && `.${utiles}`);
}

/** Garde `decimales` décimales, au plus proche ou en coupant. */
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

/** Affiche un nombre sans l'arrondir. `decimales` : nombre de décimales toujours affichées. */
export function formaterDecimal(valeur: string, langue: Langue, decimales = 0): string {
  const { milliers, decimale } = SEPARATEURS[langue];
  const [entiers = '0', reste = ''] = normaliserDecimal(valeur).split('.');
  const fraction = reste.padEnd(decimales, '0');
  return entiers.replace(/\B(?=(\d{3})+$)/g, milliers) + (fraction && decimale + fraction);
}

/** Un montant et son symbole, toujours placé après : `44 822,00 $`. */
export const formaterMontant = (valeur: string, symbole: string, langue: Langue, decimales = 2) =>
  `${formaterDecimal(valeur, langue, decimales)}\u00a0${symbole}`;

/** Prix d'une unité de crypto : plus il est petit, plus il montre de décimales. */
export function formaterPrix(valeur: string, langue: Langue): string {
  const prix = Number(valeur);
  const decimales = prix >= 1 ? 2 : prix >= 0.01 ? 4 : 8;
  return formaterDecimal(ajusterDecimal(valeur, decimales), langue, 2);
}

/** Quantité de crypto, coupée à 6 décimales : jamais plus que la quantité réelle, jamais zéro s'il en reste. */
export function formaterQuantite(valeur: string, langue: Langue): string {
  const coupee = ajusterDecimal(valeur, 6, 'coupe');
  return formaterDecimal(coupee === '0' ? valeur : coupee, langue, 2);
}

/** Ajoute le signe plus aux nombres positifs. */
export const avecSigne = (nombre: string) => (nombre.startsWith('-') ? nombre : `+${nombre}`);

export const formaterVariation = (pourcentage: string, langue: Langue) =>
  avecSigne(formaterMontant(ajusterDecimal(pourcentage, 2), '%', langue));

export const abregerAdresse = (adresse: string) =>
  adresse.length > 15 ? `${adresse.slice(0, 6)}…${adresse.slice(-6)}` : adresse;

/** Lit un nombre saisi (« 1 000,50 » ou « 1000.50 ») et le rend au format de l'API, ou `null`. */
export function analyserDecimal(saisie: string, langue: Langue): string | null {
  let texte = saisie.replace(/\s/g, '');
  if (langue === 'en' && /^\d{1,3}(,\d{3})+(\.\d*)?$/.test(texte)) texte = texte.replace(/,/g, '');
  if (langue !== 'en') texte = texte.replace(',', '.');
  return /^\d+(\.\d*)?$/.test(texte) ? normaliserDecimal(texte) : null;
}

/** Écrit un montant de l'API comme la personne l'aurait saisi. */
export const versSaisie = (valeur: string, langue: Langue) =>
  normaliserDecimal(valeur).replace('.', SEPARATEURS[langue].decimale);

export function estSuperieur(a: string, b: string): boolean {
  const [entiersA = '', resteA = ''] = normaliserDecimal(a).split('.');
  const [entiersB = '', resteB = ''] = normaliserDecimal(b).split('.');
  if (entiersA !== entiersB) {
    return entiersA.length === entiersB.length ? entiersA > entiersB : entiersA.length > entiersB.length;
  }
  return resteA > resteB;
}

/** Part d'un solde à proposer dans un champ, coupée à `decimales` décimales : jamais plus que le solde. */
export function calculerPart(solde: string, pourcentage: number, decimales: number): string {
  const [entiers = '0', reste = ''] = solde.split('.');
  const unites = (BigInt(entiers + reste) * BigInt(pourcentage)).toString().padStart(reste.length + 3, '0');
  const rang = unites.length - reste.length - 2;
  return ajusterDecimal(`${unites.slice(0, rang)}.${unites.slice(rang)}`, decimales, 'coupe');
}
