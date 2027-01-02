import { Op, type Sequelize, type Transaction } from 'sequelize';
import { CompteMarchand, LigneReleve, Operation, ReleveOperateur } from '../../db/models';
import { ErreurMetier, refuserChamp } from '../../lib/erreurs';
import type { ServiceAudit } from '../audit/audit.service';
import type { ServiceFichiers } from '../fichiers/fichiers.service';
import type { Auteur, ServiceLitiges } from '../litiges/litiges.service';
import { DEVISE_ORDRES } from '../operations/calculs';
import { lireReleve } from './lectureReleve';
import type { ImportReleve, LitigeReleve } from './rapprochement.schema';

const JOUR_MS = 24 * 3_600_000;
const finDe = ({ dateDebut }: ReleveOperateur) => new Date(dateDebut.getTime() + JOUR_MS);

export const releveIntrouvable = () => new ErreurMetier(404, 'RESSOURCE_INTROUVABLE', 'Ce relevé est introuvable.');

/** Comparaison des entrées d'un compte marchand avec les achats validés, jusqu'à la clôture de la journée. */
export class ServiceRapprochement {
  constructor(
    private readonly sequelize: Sequelize,
    private readonly fichiers: ServiceFichiers,
    private readonly litiges: ServiceLitiges,
    private readonly audit: ServiceAudit,
  ) {}

  /** Un nouvel import remplace le précédent, tant que personne n'a travaillé sur ses écarts. */
  async importer(demande: ImportReleve, contenu: Buffer, auteur: Auteur): Promise<string> {
    const { idCompteMarchand, dateJournee, debutJournee } = demande;
    const dateDebut = new Date(debutJournee);
    if (dateDebut > new Date()) throw refuserChamp('dateJournee', "Cette journée n'a pas commencé");
    if (!(await CompteMarchand.findByPk(idCompteMarchand))) {
      throw refuserChamp('idCompteMarchand', 'Compte marchand introuvable');
    }
    const { lignes, total } = lireReleve(contenu.toString('utf8'), dateJournee, dateDebut);
    const { idFichier } = await this.fichiers.enregistrer({
      categorie: 'releveOperateur',
      contenu,
      typeMime: 'text/csv',
      idMembre: auteur.idMembre,
      dateSuppressionPrevue: new Date(Date.now() + JOUR_MS),
    });
    return this.sequelize.transaction(async (transaction) => {
      // Un import à la fois par compte marchand.
      await CompteMarchand.findByPk(idCompteMarchand, { transaction, lock: transaction.LOCK.UPDATE });
      const ancien = await ReleveOperateur.findOne({ where: { idCompteMarchand, dateJournee }, transaction });
      if (ancien) await this.retirerLignes(ancien, transaction);
      await this.exigerTransactionsInedites(idCompteMarchand, lignes, transaction);

      const valeurs = {
        idFichier,
        dateDebut,
        totalReleve: total,
        nombreTransactions: lignes.length,
        statut: 'importe' as const,
        idMembreImport: auteur.idMembre,
      };
      const releve = ancien
        ? await ancien.update(valeurs, { transaction })
        : await ReleveOperateur.create({ ...valeurs, idCompteMarchand, dateJournee }, { transaction });
      const { idReleve } = releve;
      await LigneReleve.bulkCreate(
        lignes.map((ligne) => ({ ...ligne, idReleve })),
        { transaction },
      );
      await this.fichiers.conserver([idFichier], transaction);
      await this.comparer(releve, transaction);
      const apres = { dateJournee, idCompteMarchand, nombreTransactions: lignes.length, totalReleve: total };
      await this.tracer('releve.importe', idReleve, auteur, { apres }, transaction);
      return idReleve;
    });
  }

  /** Reprend la comparaison : un ordre a pu être validé depuis l'import. */
  async relancer(idReleve: string): Promise<void> {
    await this.sequelize.transaction(async (transaction) => {
      await this.comparer(await this.verrouiller(idReleve, transaction), transaction);
    });
  }

  async expliquer(idReleve: string, idLigneReleve: string, commentaire: string, auteur: Auteur): Promise<void> {
    await this.traiterEcart(idReleve, idLigneReleve, async (ligne, transaction) => {
      await ligne.update({ etat: 'explique', commentaire }, { transaction });
      const apres = { idLigneReleve, commentaire };
      await this.tracer('releve.ecartExplique', idReleve, auteur, { apres }, transaction);
    });
  }

  /** Le litige suit son cours ; l'écart reste à expliquer pour clôturer la journée. */
  async ouvrirLitige(
    idReleve: string,
    idLigneReleve: string,
    { motif, description }: LitigeReleve,
    auteur: Auteur,
  ): Promise<void> {
    await this.traiterEcart(idReleve, idLigneReleve, async (ligne, transaction) => {
      if (ligne.idLitige) throw new ErreurMetier(409, 'LITIGE_DEJA_OUVERT', 'Un litige suit déjà cet écart.');
      const operation = ligne.idOperation && (await Operation.findByPk(ligne.idOperation, { transaction }));
      const { idLitige, reference } = await this.litiges.creer(
        {
          motif,
          description,
          origine: 'rapprochement',
          operation: operation ? operation.reference : undefined,
          montantEnJeu: ligne.montant,
          uniteMontant: DEVISE_ORDRES,
        },
        auteur,
        transaction,
      );
      await ligne.update({ idLitige }, { transaction });
      await this.tracer('releve.litigeOuvert', idReleve, auteur, { apres: { idLigneReleve, reference } }, transaction);
    });
  }

  async cloturer(idReleve: string, auteur: Auteur): Promise<void> {
    await this.sequelize.transaction(async (transaction) => {
      const releve = await this.verrouiller(idReleve, transaction);
      if (finDe(releve) > new Date()) {
        throw new ErreurMetier(409, 'JOURNEE_EN_COURS', "Cette journée n'est pas terminée.");
      }
      await this.comparer(releve, transaction);
      const ecarts = await LigneReleve.count({ where: { idReleve, etat: 'ecart' }, transaction });
      if (ecarts > 0) {
        throw new ErreurMetier(409, 'ECARTS_A_EXPLIQUER', 'Tous les écarts doivent être expliqués avant la clôture.', {
          details: { ecarts },
        });
      }
      await releve.update(
        { statut: 'cloture', idMembreCloture: auteur.idMembre, dateCloture: new Date() },
        { transaction },
      );
      await this.tracer('releve.cloture', idReleve, auteur, {}, transaction);
    });
  }

  /**
   * Relie chaque entrée à l'achat validé qui porte son identifiant, puis ajoute les achats payés ce jour-là et
   * absents de tous les relevés du compte. Une ligne déjà expliquée n'est plus touchée.
   */
  private async comparer(releve: ReleveOperateur, transaction: Transaction): Promise<void> {
    const { idReleve, idCompteMarchand, dateDebut } = releve;
    const replacements = { idReleve, idCompteMarchand, dateDebut, dateFin: finDe(releve) };
    await this.sequelize.query(
      `UPDATE lignesReleves l
       JOIN detailsAchats d ON d.idTransactionMobileMoney = l.idTransactionOperateur
         AND d.idCompteMarchand = :idCompteMarchand
       JOIN operations o ON o.idOperation = d.idOperation AND o.statut = 'termine'
       SET l.idOperation = o.idOperation, l.etat = IF(o.montantTotal = l.montant, 'rapproche', 'ecart')
       WHERE l.idReleve = :idReleve AND l.etat = 'ecart'`,
      { replacements, transaction },
    );
    await LigneReleve.destroy({
      where: { idReleve, idTransactionOperateur: null, etat: 'ecart', idLitige: null },
      transaction,
    });
    await this.sequelize.query(
      `INSERT INTO lignesReleves (idReleve, montant, dateTransaction, idOperation, etat)
       SELECT :idReleve, o.montantTotal, COALESCE(d.dateDeclarationPaiement, o.dateFin), o.idOperation, 'ecart'
       FROM operations o JOIN detailsAchats d ON d.idOperation = o.idOperation
       WHERE d.idCompteMarchand = :idCompteMarchand AND o.statut = 'termine'
         AND COALESCE(d.dateDeclarationPaiement, o.dateFin) >= :dateDebut
         AND COALESCE(d.dateDeclarationPaiement, o.dateFin) < :dateFin
         AND NOT EXISTS (SELECT 1 FROM lignesReleves l WHERE l.idOperation = o.idOperation)
       ORDER BY o.idOperation`,
      { replacements, transaction },
    );
  }

  private async traiterEcart(
    idReleve: string,
    idLigneReleve: string,
    agir: (ligne: LigneReleve, transaction: Transaction) => Promise<void>,
  ): Promise<void> {
    await this.sequelize.transaction(async (transaction) => {
      const releve = await this.verrouiller(idReleve, transaction);
      const ligne = await LigneReleve.findOne({ where: { idLigneReleve, idReleve }, transaction });
      if (!ligne) throw new ErreurMetier(404, 'RESSOURCE_INTROUVABLE', 'Cette ligne est introuvable.');
      if (ligne.etat === 'rapproche') {
        throw new ErreurMetier(409, 'STATUT_INCOMPATIBLE', 'Cette ligne est déjà rapprochée.');
      }
      await agir(ligne, transaction);
      await releve.update({ statut: 'enCours' }, { transaction });
    });
  }

  private async retirerLignes(releve: ReleveOperateur, transaction: Transaction): Promise<void> {
    const { idReleve, idFichier } = releve;
    await this.verrouiller(idReleve, transaction);
    const travaillees = await LigneReleve.count({
      where: { idReleve, [Op.or]: [{ etat: 'explique' }, { idLitige: { [Op.ne]: null } }] },
      transaction,
    });
    if (travaillees > 0) {
      throw new ErreurMetier(409, 'RELEVE_EN_COURS', 'Des écarts de ce relevé sont déjà traités.');
    }
    await LigneReleve.destroy({ where: { idReleve }, transaction });
    await this.fichiers.abandonner(idFichier, transaction);
  }

  private async exigerTransactionsInedites(
    idCompteMarchand: string,
    lignes: { idTransactionOperateur: string }[],
    transaction: Transaction,
  ): Promise<void> {
    const releves = await ReleveOperateur.findAll({
      where: { idCompteMarchand },
      attributes: ['idReleve'],
      transaction,
    });
    const deja = await LigneReleve.findOne({
      where: {
        idReleve: releves.map(({ idReleve }) => idReleve),
        idTransactionOperateur: lignes.map((ligne) => ligne.idTransactionOperateur),
      },
      transaction,
    });
    if (!deja) return;
    throw new ErreurMetier(
      409,
      'TRANSACTION_DEJA_IMPORTEE',
      "Une transaction figure déjà dans le relevé d'un autre jour.",
      {
        details: { idTransaction: deja.idTransactionOperateur },
      },
    );
  }

  private async verrouiller(idReleve: string, transaction: Transaction): Promise<ReleveOperateur> {
    const releve = await ReleveOperateur.findByPk(idReleve, { transaction, lock: transaction.LOCK.UPDATE });
    if (!releve) throw releveIntrouvable();
    if (releve.statut === 'cloture') {
      throw new ErreurMetier(409, 'RELEVE_CLOTURE', 'Cette journée est clôturée.');
    }
    return releve;
  }

  private async tracer(
    action: string,
    idReleve: string,
    { idMembre, infos }: Auteur,
    suite: { apres?: Record<string, unknown> },
    transaction: Transaction,
  ): Promise<void> {
    await this.audit.enregistrer(
      {
        acteur: { type: 'membre', id: idMembre },
        action,
        entite: 'relevesOperateurs',
        idEntite: idReleve,
        ...suite,
        infos,
      },
      transaction,
    );
  }
}
