import { describe, expect, it } from 'vitest';
import en from '@/messages/en.json';
import fr from '@/messages/fr.json';

type Arbre = { [cle: string]: string | Arbre };

function aplatir(arbre: Arbre, prefixe = ''): [string, string][] {
  return Object.entries(arbre).flatMap(([cle, valeur]): [string, string][] =>
    typeof valeur === 'string' ? [[prefixe + cle, valeur]] : aplatir(valeur, `${prefixe}${cle}.`),
  );
}

const variables = (texte: string) => (texte.match(/\{\w+\}|<\/?\w+>/g) ?? []).sort();

describe('textes', () => {
  const francais = aplatir(fr);
  const anglais = new Map(aplatir(en));

  it('ont les mêmes clés en français et en anglais', () => {
    expect([...anglais.keys()].sort()).toEqual(francais.map(([cle]) => cle).sort());
  });

  it('utilisent les mêmes variables et balises dans les deux langues', () => {
    for (const [cle, texte] of francais) {
      expect(variables(anglais.get(cle) ?? ''), cle).toEqual(variables(texte));
    }
  });

  it('ne contiennent ni tiret cadratin ni texte vide', () => {
    for (const [cle, texte] of [...francais, ...anglais]) {
      expect(texte.trim(), cle).not.toBe('');
      expect(texte, cle).not.toContain('\u2014');
    }
  });
});
