import i18n from '@/i18n';
import { lireQrAdresse, ressembleAdresse } from '@/utils/adresses';
import { formaterAnciennete, formaterDuree, formaterNumero, initiales } from '@/utils/format';
import { evaluerMotDePasse } from '@/utils/motDePasse';

describe('mot de passe', () => {
  it.each([
    ['', 'faible', false],
    ['Kivu1', 'faible', false],
    ['kivukivu', 'moyenne', false],
    ['Kivukivu', 'moyenne', false],
    ['kivu2026', 'moyenne', false],
    ['Kivu2026', 'forte', true],
    ['Élan2026', 'forte', true],
  ])('évalue « %s » comme %s', (valeur, force, estAccepte) => {
    expect(evaluerMotDePasse(valeur, 8)).toMatchObject({ force, estAccepte });
  });

  it('suit la longueur minimale du back-office', () => {
    expect(evaluerMotDePasse('Kivu2026', 10).estAccepte).toBe(false);
  });
});

describe('durées et noms', () => {
  it('écrit une durée courte', () => {
    expect([0, 9, 60, 125].map(formaterDuree)).toEqual(['0:00', '0:09', '1:00', '2:05']);
  });

  it("écrit l'ancienneté, sans durée négative quand l'horloge du téléphone retarde", async () => {
    await i18n.changeLanguage('fr');
    const maintenant = Date.UTC(2026, 11, 27);
    const ilYA = (minutes: number) => formaterAnciennete(new Date(maintenant - minutes * 60_000), i18n.t, maintenant);
    expect(ilYA(-5)).toBe(ilYA(0));
    const textes = [0, 1, 5, 60, 3 * 1440, 60 * 1440].map(ilYA);
    expect(new Set(textes).size).toBe(6);
    expect(textes[2]).toContain('5');
    expect(textes[4]).toContain('3');
    expect(textes[5]).toContain('2');
  });

  it('garde les initiales accentuées', () => {
    expect(initiales('élodie', 'Mbuyi')).toBe('ÉM');
    expect(initiales('', '')).toBe('');
  });
});

describe('adresses et numéros', () => {
  const TRON = 'TQn9Y2khEsLJW1ChVWFMSMeRDow5Kx7LpD';
  const EVM = '0x52908400098527886E0F7030069857D2E4169EE7';

  it("reconnaît la forme d'une adresse selon son réseau", () => {
    expect(ressembleAdresse('TRC20', TRON)).toBe(true);
    expect(ressembleAdresse('TRC20', EVM)).toBe(false);
    expect(ressembleAdresse('BEP20', EVM)).toBe(true);
    expect(ressembleAdresse('BEP20', TRON)).toBe(false);
  });

  it("retire d'un QR code ce qui entoure l'adresse", () => {
    expect(lireQrAdresse(TRON)).toBe(TRON);
    expect(lireQrAdresse(` tron:${TRON}?amount=5 `)).toBe(TRON);
    expect(lireQrAdresse(`ethereum:${EVM}@56?value=1`)).toBe(EVM);
  });

  it('écrit un numéro par groupes', () => {
    expect(formaterNumero('+243990000210', '+243')).toBe('+243 99 000 0210');
    expect(formaterNumero('0990000210', '+243')).toBe('0990000210');
  });
});
