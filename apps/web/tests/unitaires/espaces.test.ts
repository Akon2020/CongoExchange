import { describe, expect, it } from 'vitest';
import { espaceProtege, lireSuite } from '@/config/espaces';
import { evaluerMotDePasse } from '@/lib/motDePasse';

describe('espaceProtege', () => {
  it.each([
    ['/', null],
    ['/tarifs', null],
    ['/connexion', null],
    ['/tableau-de-bord', 'client'],
    ['/profil/securite', 'client'],
    ['/admin', 'equipe'],
    ['/admin/administration/audit/12', 'equipe'],
    ['/admin/connexion', null],
    ['/admin/rejoindre', null],
  ])('%s : %s', (chemin, attendu) => {
    expect(espaceProtege(chemin)).toBe(attendu);
  });
});

describe('lireSuite', () => {
  const lire = (suite: string, espace: 'client' | 'equipe' = 'client') =>
    lireSuite(`?${new URLSearchParams({ suite }).toString()}`, espace);

  it('revient à une page protégée du même espace', () => {
    expect(lire('/profil/securite')).toBe('/profil/securite');
    expect(lire('/admin/profil', 'equipe')).toBe('/admin/profil');
  });

  it.each(['//exemple.com', 'https://exemple.com', '/\\exemple.com', 'javascript:alert(1)', '/connexion', '/admin', ''])(
    'ignore « %s »',
    (suite) => expect(lire(suite)).toBe('/tableau-de-bord'),
  );
});

describe('evaluerMotDePasse', () => {
  const client = { longueurMinimale: 8, specialObligatoire: false };

  it.each([
    ['Kivu2026', true, 3],
    ['Kivu-2026', true, 4],
    ['kivu2026', false, 2],
    ['Kivu26', false, 2],
    ['Élan2026', true, 3],
  ])('%s', (valeur, estAccepte, force) => {
    expect(evaluerMotDePasse(valeur, client)).toMatchObject({ estAccepte, force });
  });

  it("exige un caractère spécial pour l'équipe", () => {
    const equipe = { longueurMinimale: 12, specialObligatoire: true };
    expect(evaluerMotDePasse('KivuEquipe2026', equipe).estAccepte).toBe(false);
    expect(evaluerMotDePasse('KivuEquipe-2026', equipe).estAccepte).toBe(true);
  });
});
