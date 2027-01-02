import { describe, expect, it } from 'vitest';
import { minutesDepuis, tonAttente } from '@/components/admin/durees';
import { enMegaoctets, lireEnAdresse } from '@/lib/images';

describe("attente d'une vérification", () => {
  it('se colore selon le délai annoncé', () => {
    expect(tonAttente(5 * 60, 24 * 60)).toBe('success');
    expect(tonAttente(8 * 60, 24 * 60)).toBe('warning');
    expect(tonAttente(24 * 60, 24 * 60)).toBe('warning');
    expect(tonAttente(24 * 60 + 1, 24 * 60)).toBe('danger');
  });

  it("n'est jamais négative, même si l'horloge du poste retarde", () => {
    const maintenant = new Date('2026-06-03T10:00:00Z');
    expect(minutesDepuis('2026-06-03T07:59:30Z', maintenant)).toBe(120);
    expect(minutesDepuis('2026-06-03T10:01:00Z', maintenant)).toBe(0);
  });
});

describe('photos', () => {
  it('se lisent en mémoire', async () => {
    await expect(lireEnAdresse(new Blob(['ab'], { type: 'image/png' }))).resolves.toBe('data:image/png;base64,YWI=');
  });

  it('montrent leur taille en mégaoctets', () => {
    expect(enMegaoctets(1_258_291, 'fr')).toBe('1,2');
    expect(enMegaoctets(10, 'fr')).toBe('0,1');
  });
});
