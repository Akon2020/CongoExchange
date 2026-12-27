// L'ordre compte : Edge et Opera se présentent aussi comme Chrome, et Chrome comme Safari.
const NAVIGATEURS: [RegExp, string][] = [
  [/Edg(e|A|iOS)?\//, 'Edge'],
  [/OPR\/|Opera/, 'Opera'],
  [/SamsungBrowser\//, 'Samsung Internet'],
  [/Firefox\/|FxiOS\//, 'Firefox'],
  [/Chrome\/|CriOS\//, 'Chrome'],
  [/Safari\//, 'Safari'],
];

const SYSTEMES: [RegExp, string][] = [
  [/iPhone/, 'iPhone'],
  [/iPad/, 'iPad'],
  [/Android/, 'Android'],
  [/Windows/, 'Windows'],
  [/Mac OS X|Macintosh/, 'macOS'],
  [/Linux/, 'Linux'],
];

const reconnaitre = (liste: [RegExp, string][], texte: string) =>
  liste.find(([motif]) => motif.test(texte))?.[1];

/** « Chrome · Windows », à partir de l'en-tête User-Agent. */
export function nommerNavigateur(agent: string): string {
  const parties = [reconnaitre(NAVIGATEURS, agent), reconnaitre(SYSTEMES, agent)].filter(Boolean);
  return parties.join(' · ') || 'Appareil inconnu';
}
