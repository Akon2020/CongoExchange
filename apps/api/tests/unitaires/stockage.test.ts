import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { reconnaitreImage } from '../../src/lib/images';
import { StockageDossier } from '../../src/lib/stockage';
import { etatIdentite } from '../../src/modules/identite/etatIdentite';

describe('StockageDossier', () => {
  let racine: string;
  let stockage: StockageDossier;
  beforeAll(async () => {
    racine = await mkdtemp(join(tmpdir(), 'ce-stockage-'));
    stockage = new StockageDossier(racine);
  });
  afterAll(() => rm(racine, { recursive: true, force: true }));

  it('écrit, relit et supprime un contenu', async () => {
    await stockage.ecrire('selfie/a1', Buffer.from([0, 255, 10]));
    expect(await stockage.lire('selfie/a1')).toEqual(Buffer.from([0, 255, 10]));
    await stockage.supprimer('selfie/a1');
    await expect(stockage.lire('selfie/a1')).rejects.toThrow();
    await expect(stockage.supprimer('selfie/a1')).resolves.toBeUndefined();
  });

  it("n'écrase jamais un contenu", async () => {
    await stockage.ecrire('selfie/b1', Buffer.from('premier'));
    await expect(stockage.ecrire('selfie/b1', Buffer.from('second'))).rejects.toThrow();
    expect((await stockage.lire('selfie/b1')).toString()).toBe('premier');
  });

  it.each(['../secret', 'a/../../b', '/etc/passwd', 'C:\\secret', '', 'a//b'])('refuse la clé « %s »', async (cle) => {
    await expect(stockage.ecrire(cle, Buffer.from('x'))).rejects.toThrow('Clé de stockage invalide');
    expect(await readdir(racine)).toEqual(['selfie']);
  });
});

describe('reconnaitreImage', () => {
  it("se fie au contenu et non au type annoncé", () => {
    expect(reconnaitreImage(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1]))).toBe('image/jpeg');
    expect(reconnaitreImage(Buffer.from('89504e470d0a1a0a00', 'hex'))).toBe('image/png');
    expect(reconnaitreImage(Buffer.from('<svg onload="alert(1)">'))).toBeNull();
    expect(reconnaitreImage(Buffer.from('GIF89a'))).toBeNull();
    expect(reconnaitreImage(Buffer.alloc(0))).toBeNull();
  });
});

describe('etatIdentite', () => {
  it.each([
    [0, null, 'nonVerifiee'],
    [0, 'enAttente', 'enAttente'],
    [0, 'enCours', 'enAttente'],
    [0, 'refusee', 'refusee'],
    [0, 'nouveauDocumentDemande', 'documentDemande'],
    [1, 'validee', 'verifiee'],
    [1, 'refusee', 'verifiee'],
  ] as const)('niveau %s, demande %s : %s', (niveau, statut, attendu) => {
    expect(etatIdentite(niveau, statut)).toBe(attendu);
  });
});
