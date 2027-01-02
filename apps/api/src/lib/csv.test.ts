import { ecrireCsv, lireCsv } from './csv';

describe('CSV', () => {
  it.each([
    ['points-virgules', 'a;b\n1,5;2\n'],
    ['virgules', 'a,b\r\n"1,5",2'],
    ['tabulations et marque de début', '\uFEFFa\tb\n1,5\t2\n\n'],
  ])('lit un fichier avec %s', (_nom, texte) => {
    expect(lireCsv(texte)).toEqual([
      ['a', 'b'],
      ['1,5', '2'],
    ]);
  });

  it('respecte les guillemets', () => {
    expect(lireCsv('a;b\n"x;""y""\nz"; 2 \n')).toEqual([
      ['a', 'b'],
      ['x;"y"\nz', '2'],
    ]);
    expect(lireCsv('')).toEqual([]);
  });

  it("relit ce qu'il écrit", () => {
    const lignes = [
      ['a', 'b;c'],
      ['"cité"', 'deux\nlignes'],
    ];
    expect(lireCsv(ecrireCsv(lignes))).toEqual(lignes);
  });

  it('neutralise les formules, pas les nombres', () => {
    expect(ecrireCsv([['=1+1', '+243970000412', '@x', '-2,50', '-3', 4, null]])).toBe(
      "\uFEFF'=1+1;'+243970000412;'@x;-2,50;-3;4;\r\n",
    );
  });
});
