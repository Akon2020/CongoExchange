import { Op, QueryTypes, type Sequelize, type Transaction } from 'sequelize';
import { Fichier, MessageTicket, Operation, PieceJointeTicket, Ticket } from '../../db/models';
import { ErreurMetier, refuserChamp } from '../../lib/erreurs';
import { exigerImage } from '../../lib/images';
import { tirerReference } from '../../lib/reference';
import { estMobile, type InfosRequete } from '../../lib/requete';
import type { ServiceFichiers } from '../fichiers/fichiers.service';
import type { ServiceLectureOperations } from '../operations/lectureOperations.service';
import type { NouveauMessage, NouveauTicket, PageTickets } from './support.schema';

const DUREE_PROVISOIRE_MS = 24 * 3_600_000;
const IMAGES_PROVISOIRES = 6;

export type Expediteur = { idUtilisateur: string } | { idMembre: string };

export const ticketIntrouvable = () => new ErreurMetier(404, 'RESSOURCE_INTROUVABLE', 'Cette demande est introuvable.');

/** Assistance, côté client : demandes, messages et images jointes. */
export class ServiceTickets {
  constructor(
    private readonly sequelize: Sequelize,
    private readonly fichiers: ServiceFichiers,
    private readonly lectureOperations: ServiceLectureOperations,
  ) {}

  async lister(idUtilisateur: string, { curseur, limite }: PageTickets) {
    const tickets = await Ticket.findAll({
      where: { idUtilisateur, ...(curseur ? { idTicket: { [Op.lt]: curseur } } : {}) },
      order: [['idTicket', 'DESC']],
      limit: limite + 1,
    });
    const page = tickets.slice(0, limite);
    return {
      donnees: await this.resumer(page, false),
      curseurSuivant: tickets.length > limite ? (page.at(-1)?.idTicket ?? null) : null,
    };
  }

  async lire(idUtilisateur: string, reference: string) {
    const ticket = await Ticket.findOne({ where: { reference, idUtilisateur } });
    if (!ticket) throw ticketIntrouvable();
    const [resume] = await this.resumer([ticket], false);
    if (!resume) throw ticketIntrouvable();
    const messages = await MessageTicket.findAll({
      where: { idTicket: ticket.idTicket, estNoteInterne: false },
      order: [['idMessageTicket', 'ASC']],
    });
    const pieces = await lirePieces(messages);
    return {
      ...resume,
      messages: messages.map(({ idMessageTicket, auteur, contenu, dateCreation }) => ({
        idMessageTicket,
        auteur: auteur === 'membre' ? ('equipe' as const) : auteur,
        contenu,
        pieces: pieces.get(idMessageTicket) ?? [],
        dateCreation,
      })),
    };
  }

  async ouvrir(idUtilisateur: string, demande: NouveauTicket, { plateforme }: InfosRequete) {
    const { categorie, sujet, operation: referenceOperation } = demande;
    // Une opération étrangère au client est introuvable.
    if (referenceOperation) await this.lectureOperations.lire(idUtilisateur, referenceOperation);
    const reference = await this.sequelize.transaction(async (transaction) => {
      const operation = referenceOperation
        ? await Operation.findOne({ where: { reference: referenceOperation }, transaction })
        : null;
      const ticket = await Ticket.create(
        {
          reference: await tirerReference(
            'T',
            4,
            async (candidate) => (await Ticket.count({ where: { reference: candidate }, transaction })) > 0,
          ),
          idUtilisateur,
          idOperation: operation?.idOperation ?? null,
          categorie,
          sujet,
          canal: estMobile(plateforme) ? 'application' : 'web',
        },
        { transaction },
      );
      await this.ecrire(ticket, demande, { idUtilisateur }, transaction);
      return ticket.reference;
    });
    return this.lire(idUtilisateur, reference);
  }

  /** Un message du client rend la main à l'équipe, et rouvre une demande résolue. */
  async repondre(idUtilisateur: string, reference: string, message: NouveauMessage) {
    await this.sequelize.transaction(async (transaction) => {
      const ticket = await verrouillerTicket(reference, transaction, { idUtilisateur });
      await this.ecrire(ticket, message, { idUtilisateur }, transaction);
      await ticket.update({ statut: 'ouvert', dateResolution: null }, { transaction });
    });
    return this.lire(idUtilisateur, reference);
  }

  /** Garde une image en attendant le message. Sans message, elle est effacée. */
  async envoyerPiece(expediteur: Expediteur, corps: unknown) {
    const { contenu, typeMime } = exigerImage(corps);
    const dateSuppressionPrevue = new Date(Date.now() + DUREE_PROVISOIRE_MS);
    const { idFichier, tailleOctets } = await this.fichiers.enregistrer({
      ...expediteur,
      categorie: 'pieceJointeTicket',
      contenu,
      typeMime,
      dateSuppressionPrevue,
    });
    if ('idUtilisateur' in expediteur) {
      await this.fichiers.limiterProvisoires(expediteur.idUtilisateur, IMAGES_PROVISOIRES, 'pieceJointeTicket');
    }
    return { idFichier, typeMime, tailleOctets, dateSuppressionPrevue };
  }

  /** Image jointe à un message que le client peut lire. */
  async lirePiece(idUtilisateur: string, reference: string, idPieceJointe: string) {
    const ticket = await Ticket.findOne({ where: { reference, idUtilisateur } });
    if (!ticket) throw ticketIntrouvable();
    return this.fichiers.lire(await trouverPiece(ticket, idPieceJointe, { estNoteInterne: false }));
  }

  /** Ajoute un message et y rattache les images que son auteur vient d'envoyer. */
  async ecrire(
    { idTicket, statut }: Ticket,
    { contenu, fichiers, estNoteInterne = false }: NouveauMessage & { estNoteInterne?: boolean },
    auteur: Expediteur,
    transaction: Transaction,
  ): Promise<void> {
    if (statut === 'ferme') {
      throw new ErreurMetier(409, 'DEMANDE_FERMEE', 'Cette demande est fermée. Ouvrez-en une nouvelle.');
    }
    const estMembre = 'idMembre' in auteur;
    const { idMessageTicket } = await MessageTicket.create(
      {
        idTicket,
        auteur: estMembre ? 'membre' : 'client',
        idMembre: estMembre ? auteur.idMembre : null,
        contenu,
        estNoteInterne,
      },
      { transaction },
    );
    if (fichiers.length === 0) return;
    const images = await Fichier.findAll({
      where: {
        ...auteur,
        idFichier: fichiers,
        categorie: 'pieceJointeTicket',
        dateSuppressionPrevue: { [Op.gt]: new Date() },
      },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
    if (images.length !== fichiers.length) throw refuserChamp('fichiers', 'Renvoyez cette image');
    await this.fichiers.conserver(fichiers, transaction);
    await PieceJointeTicket.bulkCreate(
      fichiers.map((idFichier) => ({ idMessageTicket, idFichier })),
      { transaction },
    );
  }

  /** Champs communs aux listes du client et de l'équipe. Le client ne voit pas la date d'une note interne. */
  async resumer(tickets: Ticket[], avecNotes: boolean) {
    if (tickets.length === 0) return [];
    const [operations, derniers] = await Promise.all([
      Operation.findAll({
        attributes: ['idOperation', 'reference'],
        where: { idOperation: tickets.map(({ idOperation }) => idOperation).filter((id) => id !== null) },
      }),
      this.sequelize.query<{ idTicket: string; dateCreation: Date }>(
        `SELECT idTicket, MAX(dateCreation) AS dateCreation FROM messagesTickets
         WHERE idTicket IN (:ids) ${avecNotes ? '' : 'AND estNoteInterne = 0'} GROUP BY idTicket`,
        { type: QueryTypes.SELECT, replacements: { ids: tickets.map(({ idTicket }) => idTicket) } },
      ),
    ]);
    const references = new Map(operations.map(({ idOperation, reference }) => [idOperation, reference]));
    const dates = new Map(derniers.map(({ idTicket, dateCreation }) => [String(idTicket), dateCreation]));
    return tickets.map(({ idTicket, reference, sujet, categorie, statut, idOperation, dateCreation }) => ({
      reference,
      sujet,
      categorie,
      statut,
      operation: (idOperation && references.get(idOperation)) ?? null,
      dateDernierMessage: dates.get(idTicket) ?? dateCreation,
      dateCreation,
    }));
  }
}

/** Lit et verrouille une demande. Celle d'un autre client est introuvable. */
export async function verrouillerTicket(
  reference: string,
  transaction: Transaction,
  filtre: { idUtilisateur?: string } = {},
): Promise<Ticket> {
  const ticket = await Ticket.findOne({
    where: { reference, ...filtre },
    transaction,
    lock: transaction.LOCK.UPDATE,
  });
  if (!ticket) throw ticketIntrouvable();
  return ticket;
}

/** Fichier d'une image jointe à la demande. */
export async function trouverPiece(
  { idTicket }: Ticket,
  idPieceJointe: string,
  filtre: { estNoteInterne?: boolean } = {},
): Promise<string> {
  const piece = await PieceJointeTicket.findByPk(idPieceJointe);
  const message =
    piece && (await MessageTicket.findOne({ where: { idMessageTicket: piece.idMessageTicket, idTicket, ...filtre } }));
  if (!message) throw new ErreurMetier(404, 'RESSOURCE_INTROUVABLE', 'Cette image est introuvable.');
  return piece.idFichier;
}

/** Images jointes, par message. */
export async function lirePieces(messages: MessageTicket[]) {
  const pieces = await PieceJointeTicket.findAll({
    where: { idMessageTicket: messages.map(({ idMessageTicket }) => idMessageTicket) },
    order: [['idPieceJointe', 'ASC']],
  });
  const fichiers = await Fichier.findAll({ where: { idFichier: pieces.map(({ idFichier }) => idFichier) } });
  const types = new Map(fichiers.map(({ idFichier, typeMime }) => [idFichier, typeMime]));
  const parMessage = new Map<string, { idPieceJointe: string; typeMime: string }[]>();
  for (const { idPieceJointe, idMessageTicket, idFichier } of pieces) {
    const liste = parMessage.get(idMessageTicket) ?? [];
    liste.push({ idPieceJointe, typeMime: types.get(idFichier) ?? '' });
    parMessage.set(idMessageTicket, liste);
  }
  return parMessage;
}
