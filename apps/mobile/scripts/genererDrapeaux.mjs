// Copie les drapeaux des pays servis, et celui du dollar, dans src/components/ui/drapeaux.ts : `npm run drapeaux`.
// Le paquet complet pèse plus d'un mégaoctet, l'application n'en embarque que ces dessins.
import { writeFileSync } from 'node:fs';
import { AO, BF, BJ, CD, CG, CI, CM, DZ, GA, GN, MA, ML, NE, NG, SN, TG, TN, US } from 'country-flag-icons/string/3x2';

const PAYS = { AO, BF, BJ, CD, CG, CI, CM, DZ, GA, GN, MA, ML, NE, NG, SN, TG, TN, US };

const lignes = Object.entries(PAYS).map(([code, dessin]) => `  ${code}: ${JSON.stringify(dessin)},`);
const contenu = `// Fichier généré par \`npm run drapeaux\`. Ne pas modifier à la main.
// Dessins : country-flag-icons (licence MIT).

export const DRAPEAUX: Record<string, string> = {
${lignes.join('\n')}
};
`;
writeFileSync(new URL('../src/components/ui/drapeaux.ts', import.meta.url), contenu);
