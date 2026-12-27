import { randomBytes } from 'node:crypto';
import { Coffre, egales } from '../../src/lib/chiffrement';
import { z } from '../../src/lib/zod';

const coffre = new Coffre(randomBytes(32));
const dans = (ms: number) => new Date(Date.now() + ms);

describe('Coffre', () => {
  it('relit ce qu\'il a chiffré, avec un résultat différent à chaque fois', () => {
    const [a, b] = [coffre.chiffrer('essai', 'secret'), coffre.chiffrer('essai', 'secret')];
    expect(coffre.dechiffrer('essai', a)).toBe('secret');
    expect(a.equals(b)).toBe(false);
  });

  it('refuse une donnée modifiée, un autre usage ou une autre clé', () => {
    const donnee = coffre.chiffrer('essai', 'secret');
    const modifiee = Buffer.from(donnee);
    modifiee.writeUInt8(modifiee.readUInt8(30) ^ 1, 30);
    expect(() => coffre.dechiffrer('essai', modifiee)).toThrow();
    expect(() => coffre.dechiffrer('autre', donnee)).toThrow();
    expect(() => new Coffre(randomBytes(32)).dechiffrer('essai', donnee)).toThrow();
  });

  it('ouvre un jeton scellé jusqu\'à son expiration, pour le même usage', () => {
    const schema = z.object({ id: z.string() });
    expect(coffre.ouvrir('a', coffre.sceller('a', { id: '1' }, dans(1000)), schema)).toEqual({ id: '1' });
    expect(coffre.ouvrir('b', coffre.sceller('a', { id: '1' }, dans(1000)), schema)).toBeNull();
    expect(coffre.ouvrir('a', coffre.sceller('a', { id: '1' }, dans(-1)), schema)).toBeNull();
    expect(coffre.ouvrir('a', 'illisible', schema)).toBeNull();
  });

  it('compare sans dépendre de la position de la différence', () => {
    expect(egales('482916', '482916')).toBe(true);
    expect(egales('482916', '482917')).toBe(false);
    expect(egales('482916', '4829')).toBe(false);
  });
});
