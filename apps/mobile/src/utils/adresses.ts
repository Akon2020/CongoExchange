const EVM = /^0x[0-9a-fA-F]{40}$/;
/** Forme des adresses, pour aider à la saisie. L'API contrôle aussi la somme de contrôle. */
const FORMES: Record<string, RegExp> = {
  TRC20: /^T[1-9A-HJ-NP-Za-km-z]{33}$/,
  BEP20: EVM,
  ERC20: EVM,
};
const AUTRES = /^[A-Za-z0-9:_-]{20,128}$/;

export const ressembleAdresse = (reseau: string, adresse: string): boolean => (FORMES[reseau] ?? AUTRES).test(adresse);

/** Adresse contenue dans un QR code : « tron:T...?amount=10 » devient « T... ». */
export const lireQrAdresse = (contenu: string): string =>
  contenu
    .trim()
    .replace(/^[a-z]+:/, '')
    .replace(/[?@].*$/, '');
