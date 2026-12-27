import { nommerNavigateur } from '../../src/lib/appareil';
import { masquerEmail, masquerIp } from '../../src/lib/masquage';
import { hacherMotDePasse, manquesMotDePasse, verifierMotDePasse } from '../../src/lib/motDePasse';

describe('masquage', () => {
  it('garde de quoi reconnaître une adresse', () => {
    expect(masquerEmail('roland.r@exemple.com')).toBe('r•••••@exemple.com');
    expect(masquerIp('41.243.7.12')).toBe('41.243.•••.12');
    expect(masquerIp('2c0f:fe38:2400::1')).toBe('2c0f:fe38:•••');
  });
});

describe('nommerNavigateur', () => {
  it.each([
    ['Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36', 'Chrome · Windows'],
    ['Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 Chrome/143.0.0.0 Safari/537.36 Edg/143.0.0.0', 'Edge · Windows'],
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Safari/604.1', 'Safari · iPhone'],
    ['Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0', 'Firefox · Linux'],
    ['curl/8.0', 'Appareil inconnu'],
  ])('reconnaît %s', (agent, nom) => {
    expect(nommerNavigateur(agent)).toBe(nom);
  });
});

describe('mot de passe', () => {
  it('cite chaque règle non respectée', () => {
    const client = { longueurMinimale: 8, caractereSpecial: false };
    expect(manquesMotDePasse('Kivu2026', client)).toEqual([]);
    expect(manquesMotDePasse('kivu', client)).toEqual([
      '8 caractères minimum',
      'Une majuscule et une minuscule',
      'Un chiffre',
    ]);
    expect(manquesMotDePasse('Kivu2026Goma', { longueurMinimale: 12, caractereSpecial: true })).toEqual([
      'Un caractère spécial',
    ]);
  });

  it('hache avec argon2id et refuse un compte absent', async () => {
    const empreinte = await hacherMotDePasse('Kivu2026');
    expect(empreinte).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    await expect(verifierMotDePasse(empreinte, 'Kivu2026')).resolves.toBe(true);
    await expect(verifierMotDePasse(empreinte, 'Kivu2027')).resolves.toBe(false);
    await expect(verifierMotDePasse(null, 'leurre')).resolves.toBe(false);
  });
});
