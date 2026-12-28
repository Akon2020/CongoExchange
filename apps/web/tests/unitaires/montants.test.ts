import { describe, expect, it } from 'vitest';
import {
  abregerMontant,
  ajusterDecimal,
  avecSigne,
  formaterPrix,
  formaterQuantite,
  formaterVariation,
} from '@/lib/format';

describe('montants', () => {
  it("s'arrondissent sans nombre flottant", () => {
    expect(ajusterDecimal('1.005', 2)).toBe('1.01');
    expect(ajusterDecimal('9.995', 2)).toBe('10');
    expect(ajusterDecimal('0.004', 2)).toBe('0');
    expect(ajusterDecimal('-0.004', 2)).toBe('0');
    expect(ajusterDecimal('-0.735', 2)).toBe('-0.74');
    expect(ajusterDecimal('123456789012345678.55', 1)).toBe('123456789012345678.6');
    expect(ajusterDecimal('2.5', 0)).toBe('3');
  });

  it('montrent plus de décimales pour un petit prix', () => {
    expect(formaterPrix('44822', '$', 'fr')).toBe('44\u202f822,00\u00a0$');
    expect(formaterPrix('0.279912', '$', 'fr')).toBe('0,2799\u00a0$');
    expect(formaterPrix('0.00001234', '$', 'fr')).toBe('0,00001234\u00a0$');
    expect(formaterPrix('0.99996', '$', 'en')).toBe('1.00\u00a0$');
  });

  it('ne montrent jamais une quantité supérieure à la quantité réelle', () => {
    expect(formaterQuantite('0.9999999', 'fr')).toBe('0,999999');
    expect(formaterQuantite('100', 'fr')).toBe('100,00');
    expect(formaterQuantite('0.00000012', 'fr')).toBe('0,00000012');
    expect(formaterQuantite('0', 'fr')).toBe('0,00');
  });

  it('portent leur signe', () => {
    expect(formaterVariation('1.614', 'fr')).toBe('+1,61\u00a0%');
    expect(formaterVariation('-0.73', 'fr')).toBe('-0,73\u00a0%');
    expect(avecSigne('0,00')).toBe('+0,00');
  });

  it("s'abrègent pour un ordre de grandeur", () => {
    expect(abregerMontant('28400000000', '$', 'fr')).toMatch(/^28,4\sMd\s\$$/);
    expect(abregerMontant('28400000000', '$', 'en')).toBe('28.4B\u00a0$');
  });
});
