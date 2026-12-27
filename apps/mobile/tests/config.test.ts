import { validerEnv } from '@/config/env';
import en from '@/i18n/en.json';
import fr from '@/i18n/fr.json';
import { operationStatus } from '@/theme';

type Messages = { [cle: string]: string | Messages };

const aplatir = (messages: Messages, prefixe = ''): [string, string][] =>
  Object.entries(messages).flatMap(([cle, valeur]) =>
    typeof valeur === 'string'
      ? [[prefixe + cle, valeur] as [string, string]]
      : aplatir(valeur, `${prefixe}${cle}.`),
  );

describe("variables d'environnement", () => {
  it('accepte une configuration complète', () => {
    expect(validerEnv('local', 'http://192.168.1.10:4000').environnement).toBe('local');
    expect(validerEnv('production', 'https://api.exemple.com').urlApi).toBe('https://api.exemple.com');
  });

  it("refuse un environnement inconnu, une adresse absente ou du HTTP hors du développement", () => {
    expect(() => validerEnv('recette', 'https://api.exemple.com')).toThrow('EXPO_PUBLIC_ENVIRONNEMENT');
    expect(() => validerEnv('local', '')).toThrow('obligatoire');
    expect(() => validerEnv('production', 'http://api.exemple.com')).toThrow('HTTPS');
  });
});

describe('textes', () => {
  const francais = aplatir(fr);
  const anglais = aplatir(en);

  it('ont les mêmes clés en français et en anglais, sans valeur vide', () => {
    expect(anglais.map(([cle]) => cle).sort()).toEqual(francais.map(([cle]) => cle).sort());
    expect([...francais, ...anglais].filter(([, texte]) => !texte.trim())).toEqual([]);
  });

  it('respectent les règles de rédaction', () => {
    const interdits = [...francais, ...anglais].filter(([, texte]) => /\u2014|profit/i.test(texte));
    expect(interdits).toEqual([]);
  });

  it("couvrent tous les statuts d'opération", () => {
    expect(Object.keys(fr.statuts).sort()).toEqual(Object.keys(operationStatus).sort());
  });
});
