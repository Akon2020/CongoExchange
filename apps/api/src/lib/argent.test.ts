import {
  additionner,
  arrondir,
  diviser,
  estMontantRegistre,
  estSuperieur,
  maximum,
  multiplier,
  normaliserDecimal,
  oppose,
  partDeVariation,
  partEnPourcentage,
  sontEgaux,
  soustraire,
  tronquer,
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

  it('divise, soustrait et arrondit dans le sens attendu', () => {
    expect(soustraire('10', '0.3')).toBe('9.7');
    expect(maximum('0.3', '1', '0.5')).toBe('1');
    expect(tronquer('0.00055219999', 8)).toBe('0.00055219');
    expect(tronquer('1.999999', 0)).toBe('1');
    expect(tronquer(diviser('1', '3'), 6)).toBe('0.333333');
    expect(partEnPourcentage('50', '5', 2)).toBe('2.5');
    expect(partEnPourcentage('10.1', '2.5', 2)).toBe('0.25');
    expect(partEnPourcentage('10.2', '2.5', 2)).toBe('0.26');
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
