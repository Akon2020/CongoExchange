// Convertit les tokens du design system en variables CSS et en thème Tailwind.
// `npm run tokens` écrit le fichier, `npm run tokens:check` vérifie qu'il est à jour.
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const racine = join(import.meta.dirname, '..');
const source = join(racine, '../../docs/design/02-design-system/tokens/tokens.json');
const cible = join(racine, 'src/styles/tokens.css');

const tokens = JSON.parse(await readFile(source, 'utf8'));

const kebab = (nom) => nom.replace(/([a-z])([A-Z])|([a-z]{2})(\d)/g, '$1$3-$2$4').toLowerCase();
const rem = (px) => `${px / 16}rem`;
const bloc = (selecteur, lignes) => `${selecteur} {\n${lignes.map((l) => `  ${l};`).join('\n')}\n}`;

const couleursTheme = (theme) =>
  Object.entries(tokens.color[theme]).map(([nom, valeur]) => `--ce-${kebab(nom)}: ${valeur}`);

const couleursMarque = Object.entries(tokens.brand).flatMap(([nom, valeur]) =>
  Array.isArray(valeur)
    ? valeur.map((couleur, i) => `--color-${kebab(nom)}-${i + 1}: ${couleur}`)
    : [`--color-${kebab(nom)}: ${valeur}`],
);

const typographie = Object.entries(tokens.typography.styles).flatMap(([nom, style]) => {
  const cle = `--text-${kebab(nom)}`;
  return [
    `${cle}: ${rem(style.size)}`,
    `${cle}--line-height: ${rem(style.lineHeight)}`,
    `${cle}--font-weight: ${style.weight}`,
    ...(style.letterSpacing ? [`${cle}--letter-spacing: ${rem(style.letterSpacing)}`] : []),
  ];
});

const { motion, elevation, radius } = tokens;

const css = [
  '/* Fichier généré par `npm run tokens`. Ne pas modifier à la main. */',
  bloc(':root', ['color-scheme: light', ...couleursTheme('light')]),
  bloc("[data-theme='dark']", ['color-scheme: dark', ...couleursTheme('dark')]),
  bloc('@theme inline', [
    '--color-*: initial',
    '--color-white: #ffffff',
    ...Object.keys(tokens.color.light).map((nom) => `--color-${kebab(nom)}: var(--ce-${kebab(nom)})`),
    ...couleursMarque,
    '--text-*: initial',
    ...typographie,
    '--radius-*: initial',
    ...Object.entries(radius).map(([nom, valeur]) => `--radius-${nom}: ${valeur}px`),
    '--shadow-*: initial',
    ...['level1', 'level2', 'level3'].map((niveau) => {
      const { y, blur, color } = elevation[niveau];
      return `--shadow-${niveau.at(-1)}: 0 ${y}px ${blur}px ${color}`;
    }),
    '--breakpoint-*: initial',
    '--breakpoint-tablette: 48rem',
    '--breakpoint-bureau: 64rem',
    `--default-transition-duration: ${motion.fast}ms`,
    `--default-transition-timing-function: ${motion.easingStandard}`,
  ]),
].join('\n\n');

if (process.argv.includes('--verifier')) {
  const actuel = (await readFile(cible, 'utf8')).replaceAll('\r\n', '\n');
  if (actuel !== `${css}\n`) {
    console.error('src/styles/tokens.css est obsolète : lancer `npm run tokens`.');
    process.exit(1);
  }
} else {
  await writeFile(cible, `${css}\n`);
}
