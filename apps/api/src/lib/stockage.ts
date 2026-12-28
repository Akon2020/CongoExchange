import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

/** Range des contenus déjà chiffrés, désignés par une clé. Aucun contenu n'a d'adresse publique. */
export interface Stockage {
  ecrire(cle: string, contenu: Buffer): Promise<void>;
  lire(cle: string): Promise<Buffer>;
  /** Sans effet si la clé n'existe plus. */
  supprimer(cle: string): Promise<void>;
}

/** Dossier privé du serveur, hors de tout dossier servi par le web. */
export class StockageDossier implements Stockage {
  constructor(private readonly racine: string) {}

  async ecrire(cle: string, contenu: Buffer): Promise<void> {
    const chemin = this.chemin(cle);
    await mkdir(dirname(chemin), { recursive: true, mode: 0o700 });
    await writeFile(chemin, contenu, { flag: 'wx', mode: 0o600 });
  }

  lire(cle: string): Promise<Buffer> {
    return readFile(this.chemin(cle));
  }

  async supprimer(cle: string): Promise<void> {
    await rm(this.chemin(cle), { force: true });
  }

  private chemin(cle: string): string {
    if (!/^[\w-]+(\/[\w-]+)*$/.test(cle)) throw new Error('Clé de stockage invalide');
    return join(this.racine, `${cle}.bin`);
  }
}
