import { Op, type Sequelize, type Transaction, type WhereOptions } from 'sequelize';
import { Litige, Operation, PieceLitige, Utilisateur } from '../../db/models';
import { ErreurMetier, refuserChamp } from '../../lib/erreurs';
import { exigerImage } from '../../lib/images';
import { tirerReference } from '../../lib/reference';
import type { InfosRequete } from '../../lib/requete';
import type { ServiceAudit } from '../audit/audit.service';
import type { ServiceFichiers } from '../fichiers/fichiers.service';
import type { ServiceNotifications } from '../notifications/notifications.service';
import type { ControleLitige, NouveauLitige, Rattachement } from './litiges.schema';

export const LITIGES_OUVERTS: Litige['statut'][] = ['aAnalyser', 'enAttenteClient', 'remboursementPropose'];
/** Un remboursement proposé se décide d'abord : il fige l'analyse. */
const EN_ANALYSE: Litige['statut'][] = ['aAnalyser', 'enAttenteClient'];
const JOUR_MS = 24 * 3_600_000;

export interface Auteur {
  idMembre: string;
  infos: InfosRequete;
}

export const litigeIntrouvable = () => new ErreurMetier(404, 'RESSOURCE_INTROUVABLE', 'Ce litige est introuvable.');
export const etapeLitigeRefusee = () =>
  new ErreurMetier(409, 'STATUT_INCOMPATIBLE', "L'état de ce litige ne permet pas cette action.");

/** Ouverture et analyse d'un litige par l'équipe, jusqu'à la décision sans remboursement. */
export class ServiceLitiges {
  constructor(
    private readonly sequelize: Sequelize,
    private readonly fichiers: ServiceFichiers,
    private readonly notifications: ServiceNotifications,
    private readonly audit: ServiceAudit,
  ) {}

  async ouvrir(demande: NouveauLitige, auteur: Auteur): Promise<string> {
    return this.sequelize.transaction(async (transaction) => {
      const { reference } = await this.creer(demande, auteur, transaction);
      return reference;
    });
  }

  async creer(demande: NouveauLitige, auteur: Auteur, transaction: Transaction): Promise<Litige> {
    const { motif, description, origine, montantEnJeu, uniteMontant, operation, idUtilisateur } = demande;
    const lien = await this.trouverLien({ operation, idUtilisateur }, transaction);
    const litige = await Litige.create(
      {
        reference: await tirerReference(
          'L',
          4,
          async (reference) => (await Litige.count({ where: { reference }, transaction })) > 0,
        ),
        motif,
        description,
        origine,
        montantEnJeu,
        uniteMontant,
        ...lien,
      },
      { transaction },
    );
    await this.tracer('litige.ouvert', litige, auteur, { apres: { motif, origine, operation } }, transaction);
    return litige;
  }

  /** Relie le litige à une opération ou à un client retrouvé pendant l'analyse. */
  async rattacher(reference: string, rattachement: Rattachement, auteur: Auteur): Promise<void> {
    await this.traiter(reference, EN_ANALYSE, auteur, async (litige, transaction) => {
      const { idUtilisateur, idOperation } = litige;
      const lien = await this.trouverLien(rattachement, transaction);
      await litige.update(lien, { transaction });
      const suite = { avant: { idUtilisateur, idOperation }, apres: lien };
      await this.tracer('litige.rattache', litige, auteur, suite, transaction);
    });
  }

  async prendreEnCharge(reference: string, reprendre: boolean, auteur: Auteur): Promise<void> {
    await this.sequelize.transaction(async (transaction) => {
      const litige = await verrouillerLitige(reference, LITIGES_OUVERTS, transaction);
      const { idMembreAssigne: ancien } = litige;
      if (ancien === auteur.idMembre) return;
      if (ancien && !reprendre) {
        throw new ErreurMetier(409, 'LITIGE_DEJA_PRIS', 'Un collègue traite déjà ce litige.');
      }
      await this.assigner(litige, auteur, transaction);
    });
  }

  async cocher(reference: string, controles: Partial<Record<ControleLitige, boolean>>, auteur: Auteur): Promise<void> {
    await this.traiter(reference, EN_ANALYSE, auteur, async (litige, transaction) => {
      const avant = litige.controles ?? {};
      const apres = { ...avant, ...controles };
      await litige.update({ controles: apres }, { transaction });
      await this.tracer('litige.controles', litige, auteur, { avant, apres }, transaction);
    });
  }

  /** Capture d'un paiement ou autre preuve. */
  async joindre(reference: string, corps: unknown, description: string | undefined, auteur: Auteur): Promise<void> {
    // Un litige clos est refusé avant d'écrire le fichier.
    await this.sequelize.transaction((transaction) => verrouillerLitige(reference, LITIGES_OUVERTS, transaction));
    const { idFichier } = await this.fichiers.enregistrer({
      ...exigerImage(corps),
      idMembre: auteur.idMembre,
      categorie: 'pieceLitige',
      dateSuppressionPrevue: new Date(Date.now() + JOUR_MS),
    });
    await this.traiter(reference, LITIGES_OUVERTS, auteur, async (litige, transaction) => {
      await PieceLitige.create({ idLitige: litige.idLitige, idFichier, description }, { transaction });
      await this.fichiers.conserver([idFichier], transaction);
      await this.tracer('litige.pieceAjoutee', litige, auteur, {}, transaction);
    });
  }

  /** Une capture montre un nom et un numéro : chaque lecture laisse une trace. */
  async lirePiece(reference: string, idPieceLitige: string, auteur: Auteur) {
    const litige = await Litige.findOne({ where: { reference } });
    const piece = litige && (await PieceLitige.findOne({ where: { idPieceLitige, idLitige: litige.idLitige } }));
    if (!piece) throw new ErreurMetier(404, 'RESSOURCE_INTROUVABLE', 'Cette preuve est introuvable.');
    const image = await this.fichiers.lire(piece.idFichier);
    await this.sequelize.transaction((transaction) =>
      this.tracer('litige.pieceConsultee', litige, auteur, {}, transaction),
    );
    return image;
  }

  /** Pose une question au client. Le litige attend sa réponse. */
  async demanderPrecision(reference: string, message: string, auteur: Auteur): Promise<void> {
    const { litige } = await this.traiter(reference, EN_ANALYSE, auteur, async (ligne, transaction) => {
      if (!ligne.idUtilisateur) throw clientRequis();
      await ligne.update({ statut: 'enAttenteClient' }, { transaction });
      await this.tracer('litige.precisionDemandee', ligne, auteur, { motif: message.slice(0, 255) }, transaction);
    });
    this.annoncer('precisionLitige', litige, message);
  }

  /** Le client a répondu : l'analyse reprend. */
  async reprendreAnalyse(reference: string, auteur: Auteur): Promise<void> {
    await this.traiter(reference, ['enAttenteClient'], auteur, async (litige, transaction) => {
      await litige.update({ statut: 'aAnalyser' }, { transaction });
      await this.tracer('litige.analyseReprise', litige, auteur, {}, transaction);
    });
  }

  /** Décision sans remboursement : refus, ou clôture quand le problème est réglé autrement. */
  async conclure(reference: string, statut: 'refuse' | 'clos', message: string, auteur: Auteur): Promise<void> {
    const { litige } = await this.traiter(reference, EN_ANALYSE, auteur, async (ligne, transaction) => {
      await ligne.update({ statut, decision: message, dateCloture: new Date() }, { transaction });
      const action = statut === 'refuse' ? 'litige.refuse' : 'litige.clos';
      await this.tracer(action, ligne, auteur, { motif: message.slice(0, 255) }, transaction);
    });
    this.annoncer(statut === 'refuse' ? 'litigeRefuse' : 'litigeClos', litige, message);
  }

  /** Agit sur un litige verrouillé. Le premier qui agit le prend en charge. */
  async traiter<T>(
    reference: string,
    statuts: Litige['statut'][],
    auteur: Auteur,
    agir: (litige: Litige, transaction: Transaction) => Promise<T>,
  ): Promise<{ litige: Litige; resultat: T }> {
    return this.sequelize.transaction(async (transaction) => {
      const litige = await verrouillerLitige(reference, statuts, transaction);
      if (!litige.idMembreAssigne) await this.assigner(litige, auteur, transaction);
      return { litige, resultat: await agir(litige, transaction) };
    });
  }

  async tracer(
    action: string,
    { idLitige }: Litige,
    { idMembre, infos }: Auteur,
    suite: { avant?: Record<string, unknown>; apres?: Record<string, unknown>; motif?: string },
    transaction: Transaction,
  ): Promise<void> {
    await this.audit.enregistrer(
      { acteur: { type: 'membre', id: idMembre }, action, entite: 'litiges', idEntite: idLitige, ...suite, infos },
      transaction,
    );
  }

  private async assigner(litige: Litige, auteur: Auteur, transaction: Transaction): Promise<void> {
    const { idMembreAssigne, dateAssignation } = litige;
    const { idMembre } = auteur;
    await litige.update({ idMembreAssigne: idMembre, dateAssignation: dateAssignation ?? new Date() }, { transaction });
    const suite = { avant: { idMembreAssigne }, apres: { idMembreAssigne: idMembre } };
    await this.tracer('litige.prisEnCharge', litige, auteur, suite, transaction);
  }

  private async trouverLien({ operation: reference, idUtilisateur }: Rattachement, transaction: Transaction) {
    if (reference) {
      const operation = await Operation.findOne({ where: { reference }, transaction });
      if (!operation) throw refuserChamp('operation', 'Opération introuvable');
      if (idUtilisateur && idUtilisateur !== operation.idUtilisateur) {
        throw refuserChamp('idUtilisateur', "Cette opération est celle d'un autre client");
      }
      return { idOperation: operation.idOperation, idUtilisateur: operation.idUtilisateur };
    }
    if (!idUtilisateur) return {};
    if (!(await Utilisateur.findByPk(idUtilisateur, { transaction }))) {
      throw refuserChamp('idUtilisateur', 'Client introuvable');
    }
    // L'opération d'un autre client ne reste pas rattachée.
    return { idOperation: null, idUtilisateur };
  }

  private annoncer(
    code: 'precisionLitige' | 'litigeRefuse' | 'litigeClos',
    { idUtilisateur, reference }: Litige,
    message: string,
  ): void {
    if (!idUtilisateur) return;
    this.notifications.annoncer(code, idUtilisateur, { variables: () => ({ litige: reference, message }) });
  }
}

export const clientRequis = () =>
  new ErreurMetier(409, 'CLIENT_NON_RATTACHE', "Rattachez d'abord le litige à un client.");

/** Lit et verrouille un litige, s'il est dans l'un des états attendus. */
export async function verrouillerLitige(
  reference: string,
  statuts: Litige['statut'][],
  transaction: Transaction,
): Promise<Litige> {
  const litige = await Litige.findOne({ where: { reference }, transaction, lock: transaction.LOCK.UPDATE });
  if (!litige) throw litigeIntrouvable();
  if (!statuts.includes(litige.statut)) throw etapeLitigeRefusee();
  return litige;
}

export const avantCurseur = (cle: string, curseur?: string): WhereOptions[] =>
  curseur ? [{ [cle]: { [Op.lt]: curseur } }] : [];
