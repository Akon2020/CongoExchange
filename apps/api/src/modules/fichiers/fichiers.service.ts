import { createHash, randomUUID } from 'node:crypto';
import { Op, type Transaction } from 'sequelize';
import { Fichier, type CategorieFichier } from '../../db/models';
import type { Coffre } from '../../lib/chiffrement';
import type { Stockage } from '../../lib/stockage';

interface NouveauFichier {
  categorie: CategorieFichier;
  contenu: Buffer;
  typeMime: string;
  idUtilisateur?: string;
  idMembre?: string;
  dateSuppressionPrevue?: Date;
}

const TAILLE_LOT = 100;
const empreinte = (contenu: Buffer) => createHash('sha256').update(contenu).digest('hex');

/** Fichiers envoyés ou produits : contenu chiffré dans le stockage, référence dans la base. */
export class ServiceFichiers {
  constructor(
    private readonly stockage: Stockage,
    private readonly coffre: Coffre,
  ) {}

  async enregistrer({ contenu, ...reste }: NouveauFichier): Promise<Fichier> {
    const cheminStockage = `${reste.categorie}/${randomUUID()}`;
    await this.stockage.ecrire(cheminStockage, this.coffre.chiffrer(usage(cheminStockage), contenu));
    try {
      return await Fichier.create({
        ...reste,
        cheminStockage,
        tailleOctets: contenu.length,
        empreinteSha256: empreinte(contenu),
      });
    } catch (erreur) {
      await this.stockage.supprimer(cheminStockage);
      throw erreur;
    }
  }

  /** Lève une erreur si le contenu a été modifié ou échangé avec un autre. */
  async lire(idFichier: string): Promise<{ contenu: Buffer; typeMime: string }> {
    const fichier = await Fichier.findByPk(idFichier, { rejectOnEmpty: true });
    const { cheminStockage, typeMime, empreinteSha256 } = fichier;
    const contenu = this.coffre.dechiffrerOctets(usage(cheminStockage), await this.stockage.lire(cheminStockage));
    if (empreinte(contenu) !== empreinteSha256) throw new Error(`Fichier altéré : ${idFichier}`);
    return { contenu, typeMime };
  }

  /** Un fichier conservé n'a plus de date d'effacement. */
  async conserver(ids: string[], transaction: Transaction): Promise<void> {
    await Fichier.update({ dateSuppressionPrevue: null }, { where: { idFichier: ids }, transaction });
  }

  /** Un fichier remplacé est effacé par la prochaine tâche de nettoyage. */
  async abandonner(idFichier: string, transaction: Transaction): Promise<void> {
    await Fichier.update({ dateSuppressionPrevue: new Date() }, { where: { idFichier }, transaction });
  }

  /** Efface les envois d'un client restés sans suite, sauf les plus récents. */
  async limiterProvisoires(
    idUtilisateur: string,
    nombreGardes: number,
    categorie: CategorieFichier | CategorieFichier[],
  ): Promise<void> {
    const provisoires = await Fichier.findAll({
      where: { idUtilisateur, categorie, dateSuppressionPrevue: { [Op.ne]: null } },
      order: [['idFichier', 'DESC']],
    });
    await this.effacer(provisoires.slice(nombreGardes));
  }

  /** Efface les fichiers arrivés à leur date de suppression. */
  async effacerEchus(): Promise<void> {
    for (;;) {
      const lot = await Fichier.findAll({
        where: { dateSuppressionPrevue: { [Op.lte]: new Date() } },
        order: [['dateSuppressionPrevue', 'ASC']],
        limit: TAILLE_LOT,
      });
      await this.effacer(lot);
      if (lot.length < TAILLE_LOT) return;
    }
  }

  private async effacer(fichiers: Fichier[]): Promise<void> {
    for (const { idFichier, cheminStockage } of fichiers) {
      // La condition est revérifiée : le fichier a pu être rattaché à une demande entre-temps.
      const nombre = await Fichier.destroy({ where: { idFichier, dateSuppressionPrevue: { [Op.ne]: null } } });
      if (nombre > 0) await this.stockage.supprimer(cheminStockage);
    }
  }
}

/** La clé de chiffrement dépend du chemin : deux contenus échangés dans le stockage deviennent illisibles. */
const usage = (cheminStockage: string) => `fichier/${cheminStockage}`;
