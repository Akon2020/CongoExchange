import { adresseTotp, calculerTotp, genererSecretTotp, pasTotp, verifierTotp } from '../../src/lib/totp';

// Secret des vecteurs de la RFC 6238 : « 12345678901234567890 » en base32.
const SECRET = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';

describe('TOTP', () => {
  it.each([
    [59, '287082'],
    [1111111109, '081804'],
    [1111111111, '050471'],
    [1234567890, '005924'],
    [2000000000, '279037'],
    [20000000000, '353130'],
  ])('respecte les vecteurs de la RFC 6238 à %d s', (secondes, code) => {
    expect(calculerTotp(SECRET, pasTotp(new Date(secondes * 1000)))).toBe(code);
  });

  it('accepte un intervalle d\'écart, pas deux', () => {
    const maintenant = new Date(1_800_000_000_000);
    const pas = pasTotp(maintenant);
    const verifier = (ecart: number) =>
      verifierTotp(SECRET, calculerTotp(SECRET, pas + ecart), null, maintenant);
    expect([-2, -1, 0, 1, 2].map(verifier)).toEqual([null, pas - 1, pas, pas + 1, null]);
  });

  it('refuse un code déjà utilisé', () => {
    const maintenant = new Date(1_800_000_000_000);
    const pas = pasTotp(maintenant);
    expect(verifierTotp(SECRET, calculerTotp(SECRET, pas), pas, maintenant)).toBeNull();
  });

  it('crée un secret de 160 bits et une adresse lisible par les applications', () => {
    const secret = genererSecretTotp();
    expect(secret).toMatch(/^[A-Z2-7]{32}$/);
    expect(adresseTotp(secret, 'Congo Exchange', 'r@exemple.com')).toBe(
      `otpauth://totp/Congo%20Exchange:r%40exemple.com?secret=${secret}&issuer=Congo%20Exchange`,
    );
  });
});
