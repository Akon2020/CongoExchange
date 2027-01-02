import type { Marche } from '@/features/actifs/requetes';
import type { Operation } from '@/features/operations/requetes';
import { chercherMarches, filtrerMarches } from '@/features/actifs/filtres';
import { debutPeriode, grouperParDate, preciserRecherche, SANS_FILTRE, versApi } from '@/features/operations/filtres';
import {
  abregerAdresse,
  ajusterDecimal,
  analyserDecimal,
  calculerPart,
  estSuperieur,
  formaterDecimal,
  formaterMontant,
  formaterPrix,
  formaterQuantite,
  formaterVariation,
  versSaisie,
} from '@/utils/montants';
import { marches } from './actifsSimules';

describe('montants', () => {
  it.each([
    ['1234567.5', 2, '1\u202f234\u202f567,50'],
    ['240000', 0, '240\u202f000'],
    ['-0.5', 2, '-0,50'],
    ['0.123456789012345678', 2, '0,123456789012345678'],
  ])('écrit %s avec %i décimales', (valeur, decimales, attendu) => {
    expect(formaterDecimal(valeur, 'fr', decimales)).toBe(attendu);
  });

  it('place le symbole après le montant, dans les deux langues', () => {
    expect(formaterMontant('44822', '$', 'fr')).toBe('44\u202f822,00\u00a0$');
    expect(formaterMontant('44822', '$', 'en')).toBe('44,822.00\u00a0$');
  });

  it.each([
    ['1.005', 2, '1.01'],
    ['0.999', 2, '1'],
    ['-0.001', 2, '0'],
    ['12', 2, '12'],
  ])('arrondit %s à %i décimales', (valeur, decimales, attendu) => {
    expect(ajusterDecimal(valeur, decimales)).toBe(attendu);
  });

  it("n'annonce jamais plus que la quantité réelle, ni zéro s'il en reste", () => {
    expect(formaterQuantite('0.99999999', 'fr')).toBe('0,999999');
    expect(formaterQuantite('0.00000012', 'fr')).toBe('0,00000012');
    expect(formaterQuantite('100', 'fr')).toBe('100,00');
  });

  it('montre plus de décimales pour un petit prix', () => {
    expect(formaterPrix('44822.456', 'fr')).toBe('44\u202f822,46');
    expect(formaterPrix('0.279912', 'fr')).toBe('0,2799');
    expect(formaterPrix('0.0000123456', 'fr')).toBe('0,00001235');
  });

  it('donne un signe à chaque variation', () => {
    expect(formaterVariation('1.614', 'fr')).toBe('+1,61\u00a0%');
    expect(formaterVariation('-0.73', 'fr')).toBe('-0,73\u00a0%');
  });

  it('abrège une adresse longue seulement', () => {
    expect(abregerAdresse('TQn9Y2khEsLJW1ChVWFMSMeRDow5Kx7LpD')).toBe('TQn9Y2…Kx7LpD');
    expect(abregerAdresse('TQn9Y2')).toBe('TQn9Y2');
  });
});

describe('filtres des marchés', () => {
  const symboles = (liste: Marche[]) => liste.map(({ symbole }) => symbole);
  it.each([
    ['favoris', ['TRX']],
    ['hausses', ['ETH', 'TRX']],
    ['baisses', ['BNB', 'BTC', 'SOL', 'USDT']],
    ['volume', ['USDT', 'BTC', 'ETH', 'SOL', 'BNB', 'TRX']],
  ] as const)('%s', (filtre, attendus) => {
    expect(symboles(filtrerMarches(marches.donnees, filtre, ['TRX']))).toEqual(attendus);
  });

  it('cherche dans le symbole et le nom, sans accents ni majuscules', () => {
    expect(symboles(chercherMarches(marches.donnees, ' BÎT '))).toEqual(['BTC']);
    expect(symboles(chercherMarches(marches.donnees, 'eth'))).toEqual(['ETH', 'USDT']);
  });
});

describe("filtres de l'activité", () => {
  const maintenant = new Date(2026, 11, 28, 15, 30);

  it("compte aujourd'hui dans la période", () => {
    expect(debutPeriode(7, maintenant)).toBe(new Date(2026, 11, 22).toISOString());
    expect(debutPeriode(undefined, maintenant)).toBeUndefined();
  });

  it("n'envoie que les filtres choisis", () => {
    expect(versApi(SANS_FILTRE)).toEqual({ type: undefined, statut: undefined, dateDebut: undefined });
    expect(versApi({ types: ['achat', 'vente'], statut: 'sansSuite', periode: 'toutes' })).toMatchObject({
      type: 'achat,vente',
      statut: 'annule,echoue',
    });
  });

  it("cherche une crypto par son nom et ne garde que ce que l'API accepte", () => {
    expect(preciserRecherche('bitc', marches.donnees)).toBe('BTC');
    expect(preciserRecherche(' ce-482 ', marches.donnees)).toBe('ce-482');
    expect(preciserRecherche('é % _', marches.donnees)).toBeUndefined();
  });

  it('réunit les opérations du jour, puis celles de chaque mois', () => {
    const le = (...date: [number, number, number]) =>
      ({ dateCreation: new Date(...date, 12).toISOString() }) as Operation;
    const groupes = grouperParDate([le(2026, 11, 28), le(2026, 11, 3), le(2026, 11, 1), le(2025, 11, 9)], maintenant);
    expect(groupes.map(({ cle, operations }) => [cle, operations.length])).toEqual([
      ['aujourdhui', 1],
      ['2026-11', 2],
      ['2025-11', 1],
    ]);
  });
});

describe('saisie et solde', () => {
  it('lit un montant comme il a été saisi', () => {
    expect(analyserDecimal('1 000,50', 'fr')).toBe('1000.5');
    expect(analyserDecimal('1000.50', 'fr')).toBe('1000.5');
    expect(analyserDecimal('1,000.5', 'en')).toBe('1000.5');
    for (const saisie of ['', ',5', '1,2,3', '-4', '12a']) expect(analyserDecimal(saisie, 'fr')).toBeNull();
    expect(versSaisie('1000.50', 'fr')).toBe('1000,5');
  });

  it('compare sans passer par un nombre flottant', () => {
    expect(estSuperieur('10', '9.999999999999999999')).toBe(true);
    expect(estSuperieur('0.100000000000000001', '0.1')).toBe(true);
    expect(estSuperieur('10.50', '10.5')).toBe(false);
  });

  it('calcule une part sans jamais dépasser le solde', () => {
    expect(calculerPart('100', 25, 6)).toBe('25');
    expect(calculerPart('0.123456789', 50, 6)).toBe('0.061728');
    expect(calculerPart('0.123456789', 100, 6)).toBe('0.123456');
    expect(calculerPart('0', 75, 6)).toBe('0');
  });
});
