import {
  additionner,
  arrondir,
  estMontantRegistre,
  estSuperieur,
  multiplier,
  normaliserDecimal,
  oppose,
  partDeVariation,
  sontEgaux,
} from './argent';

describe('argent', () => {
  it('calcule sans perte, là où un nombre flottant se trompe', () => {
    expect(additionner('0.1', '0.2')).toBe('0.3');
    expect(additionner()).toBe('0');
    expect(additionner('999999999999999999.999999999999999999', '0.000000000000000001')).toBe('1000000000000000000');
    expect(multiplier('123456789.123456789', '0.000000001')).toBe('0.123456789123456789');
    expect(oppose('5.5')).toBe('-5.5');
  });

  it('écrit les nombres sans notation scientifique ni zéros inutiles', () => {
    expect(normaliserDecimal('10.000')).toBe('10');
    expect(normaliserDecimal('1e-9')).toBe('0.000000001');
    expect(arrondir('2.005', 2)).toBe('2.01');
    expect(arrondir('240000.4', 0)).toBe('240000');
    expect(arrondir('5', 2)).toBe('5.00');
  });

  it('compare les valeurs, pas leur écriture', () => {
    expect(sontEgaux('1.50', '1.5')).toBe(true);
    expect(sontEgaux('1.5', '1.51')).toBe(false);
    expect(estSuperieur('10', '9')).toBe(true);
    expect(estSuperieur('9', '9')).toBe(false);
  });

  it("isole la part d'une valeur due à une variation", () => {
    expect(partDeVariation('110', '10')).toBe('10');
    expect(partDeVariation('90', '-10')).toBe('-10');
    expect(partDeVariation('100', '0')).toBe('0');
  });

  it('refuse un montant nul, négatif, trop précis ou trop grand pour le registre', () => {
    expect(estMontantRegistre('0.000000000000000001')).toBe(true);
    for (const valeur of ['0', '-1', '0.0000000000000000001', '1000000000000000000']) {
      expect(estMontantRegistre(valeur)).toBe(false);
    }
  });
});
