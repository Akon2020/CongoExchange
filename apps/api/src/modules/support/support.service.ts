import { literal, Op, type Sequelize, type Transaction, type WhereOptions } from 'sequelize';
import { MembreEquipe, MessageTicket, ReponseType, Ticket, Utilisateur } from '../../db/models';
import { ErreurMetier } from '../../lib/erreurs';
import type { InfosRequete } from '../../lib/requete';
import type { ServiceAudit } from '../audit/audit.service';
import type { ServiceFichiers } from '../fichiers/fichiers.service';
import type { ServiceNotifications } from '../notifications/notifications.service';
import type { FiltresSupport, Reponse } from './support.schema';
import { lirePieces, ticketIntrouvable, trouverPiece, verrouillerTicket, type ServiceTickets } from './tickets.service';

const OUVERTS = ['ouvert', 'enAttenteClient'] as const;

interface Auteur {
  idMembre: string;
  infos: InfosRequete;
}

/** Assistance, côté équipe : file, réponses, notes internes et résolution. */
export class ServiceSupport {
  constructor(
    private readonly sequelize: Sequelize,
    private readonly tickets: ServiceTickets,
    private readonly fichiers: ServiceFichiers,
    private readonly notifications: ServiceNotifications,
    private readonly audit: ServiceAudit,
  ) {}

  async lister({ vue, recherche, curseur, limite }: FiltresSupport, idMembre: string) {
    const conditions: WhereOptions[] = [
      { statut: vue === 'resolus' ? ['resolu', 'ferme'] : [...OUVERTS] },
      ...(vue === 'aMoi' ? [{ idMembreAssigne: idMembre }] : []),
      ...(curseur ? [{ idTicket: { [Op.lt]: curseur } }] : []),
      ...(recherche ? [this.rechercher(recherche)] : []),
    ];
    const tickets = await Ticket.findAll({
      where: { [Op.and]: conditions },
      order: [['idTicket', 'DESC']],
      limit: limite + 1,
    });
    const page = tickets.slice(0, limite);
    return {
      donnees: await this.presenter(page),
      curseurSuivant: tickets.length > limite ? (page.at(-1)?.idTicket ?? null) : null,
    };
  }

  async resumer(idMembre: string) {
    const [aTraiter, ouverts, aMoi] = await Promise.all([
      Ticket.count({ where: { statut: 'ouvert' } }),
      Ticket.count({ where: { statut: [...OUVERTS] } }),
      Ticket.count({ where: { statut: [...OUVERTS], idMembreAssigne: idMembre } }),
    ]);
    return { aTraiter, ouverts, aMoi };
  }

  async lire(reference: string) {
    const ticket = await this.trouver(reference);
    const [resume] = await this.presenter([ticket]);
    if (!resume) throw ticketIntrouvable();
    const messages = await MessageTicket.findAll({
      where: { idTicket: ticket.idTicket },
      order: [['idMessageTicket', 'ASC']],
    });
    const [pieces, membres] = await Promise.all([
      lirePieces(messages),
      lireMembres(messages.map(({ idMembre }) => idMembre)),
    ]);
    return {
      ...resume,
      messages: messages.map(({ idMessageTicket, auteur, idMembre, contenu, estNoteInterne, dateCreation }) => ({
        idMessageTicket,
        auteur,
        membre: (idMembre && membres.get(idMembre)) ?? null,
        contenu,
        estNoteInterne,
        pieces: pieces.get(idMessageTicket) ?? [],
        dateCreation,
      })),
    };
  }

  async prendreEnCharge(reference: string, reprendre: boolean, auteur: Auteur): Promise<void> {
    await this.sequelize.transaction(async (transaction) => {
      const ticket = await verrouillerTicket(reference, transaction);
      const { idMembreAssigne: ancien } = ticket;
      if (ancien === auteur.idMembre) return;
      if (ancien && !reprendre) {
        throw new ErreurMetier(409, 'DEMANDE_DEJA_PRISE', 'Un collègue traite déjà cette demande.');
      }
      await this.assigner(ticket, auteur, transaction);
    });
  }

  /** La première réponse prend la demande en charge. Une note interne ne change rien pour le client. */
  async repondre(reference: string, reponse: Reponse, auteur: Auteur): Promise<void> {
    const { idMembre } = auteur;
    const ticket = await this.sequelize.transaction(async (transaction) => {
      const verrouille = await verrouillerTicket(reference, transaction);
      await this.tickets.ecrire(verrouille, reponse, { idMembre }, transaction);
      if (!reponse.estNoteInterne) {
        if (!verrouille.idMembreAssigne) await this.assigner(verrouille, auteur, transaction);
        await verrouille.update({ statut: 'enAttenteClient', dateResolution: null }, { transaction });
      }
      const action = reponse.estNoteInterne ? 'support.noteAjoutee' : 'support.reponseEnvoyee';
      await this.tracer(action, verrouille, auteur, transaction);
      return verrouille;
    });
    if (!reponse.estNoteInterne) this.annoncer('reponseAssistance', ticket);
  }

  async resoudre(reference: string, auteur: Auteur): Promise<void> {
    const ticket = await this.sequelize.transaction(async (transaction) => {
      const verrouille = await verrouillerTicket(reference, transaction);
      if (!OUVERTS.some((statut) => statut === verrouille.statut)) {
        throw new ErreurMetier(409, 'STATUT_INCOMPATIBLE', 'Cette demande est déjà résolue.');
      }
      if (!verrouille.idMembreAssigne) await this.assigner(verrouille, auteur, transaction);
      await verrouille.update({ statut: 'resolu', dateResolution: new Date() }, { transaction });
      await this.tracer('support.demandeResolue', verrouille, auteur, transaction);
      return verrouille;
    });
    this.annoncer('demandeResolue', ticket);
  }

  /** Une capture montre souvent un nom et un numéro : chaque lecture laisse une trace. */
  async lirePiece(reference: string, idPieceJointe: string, auteur: Auteur) {
    const ticket = await this.trouver(reference);
    const image = await this.fichiers.lire(await trouverPiece(ticket, idPieceJointe));
    await this.sequelize.transaction((transaction) =>
      this.tracer('support.pieceConsultee', ticket, auteur, transaction),
    );
    return image;
  }

  async listerReponsesTypes() {
    const reponses = await ReponseType.findAll({ where: { estActive: true }, order: [['titre', 'ASC']] });
    return {
      donnees: reponses.map(({ idReponseType, titre, contenu, categorie }) => ({
        idReponseType,
        titre,
        contenu,
        categorie,
      })),
    };
  }

  private async trouver(reference: string): Promise<Ticket> {
    const ticket = await Ticket.findOne({ where: { reference } });
    if (!ticket) throw ticketIntrouvable();
    return ticket;
  }

  private rechercher(recherche: string): WhereOptions {
    const debut = this.sequelize.escape(`${echapper(recherche)}%`);
    const partout = `%${echapper(recherche)}%`;
    return {
      [Op.or]: [
        { reference: recherche.toUpperCase() },
        { sujet: { [Op.like]: partout } },
        {
          idUtilisateur: {
            [Op.in]: literal(
              `(SELECT u.idUtilisateur FROM utilisateurs u
                WHERE u.prenom LIKE ${debut} OR u.nom LIKE ${debut} OR CONCAT(u.prenom, ' ', u.nom) LIKE ${debut})`,
            ),
          },
        },
        {
          idOperation: {
            [Op.in]: literal(`(SELECT o.idOperation FROM operations o WHERE o.reference LIKE ${debut})`),
          },
        },
      ],
    };
  }

  private async assigner(ticket: Ticket, auteur: Auteur, transaction: Transaction): Promise<void> {
    const avant = { idMembreAssigne: ticket.idMembreAssigne };
    await ticket.update({ idMembreAssigne: auteur.idMembre }, { transaction });
    await this.tracer('support.priseEnCharge', ticket, auteur, transaction, {
      avant,
      apres: { idMembreAssigne: auteur.idMembre },
    });
  }

  private async tracer(
    action: string,
    { idTicket }: Ticket,
    { idMembre, infos }: Auteur,
    transaction: Transaction,
    suite: { avant?: Record<string, unknown>; apres?: Record<string, unknown> } = {},
  ): Promise<void> {
    await this.audit.enregistrer(
      { acteur: { type: 'membre', id: idMembre }, action, entite: 'tickets', idEntite: idTicket, ...suite, infos },
      transaction,
    );
  }

  private annoncer(code: 'reponseAssistance' | 'demandeResolue', { idUtilisateur, reference, sujet }: Ticket): void {
    this.notifications.annoncer(code, idUtilisateur, { ticket: reference, variables: () => ({ sujet }) });
  }

  private async presenter(tickets: Ticket[]) {
    const [resumes, clients, membres] = await Promise.all([
      this.tickets.resumer(tickets, true),
      Utilisateur.findAll({ where: { idUtilisateur: tickets.map(({ idUtilisateur }) => idUtilisateur) } }),
      lireMembres(tickets.map(({ idMembreAssigne }) => idMembreAssigne)),
    ]);
    const noms = new Map(clients.map(({ idUtilisateur, prenom, nom }) => [idUtilisateur, `${prenom} ${nom}`]));
    const parReference = new Map(tickets.map((ticket) => [ticket.reference, ticket]));
    return resumes.flatMap((resume) => {
      const ticket = parReference.get(resume.reference);
      if (!ticket) return [];
      const { idUtilisateur, priorite, canal, idMembreAssigne } = ticket;
      return {
        ...resume,
        client: { idUtilisateur, nom: noms.get(idUtilisateur) ?? '' },
        priorite,
        canal,
        membre: (idMembreAssigne && membres.get(idMembreAssigne)) ?? null,
      };
    });
  }
}

/** Les jokers saisis dans une recherche sont des caractères comme les autres. */
const echapper = (texte: string) => texte.replace(/[\\%_]/g, '\\$&');

async function lireMembres(ids: (string | null)[]) {
  const membres = await MembreEquipe.findAll({ where: { idMembre: ids.filter((id) => id !== null) } });
  return new Map(membres.map(({ idMembre, nomComplet }) => [idMembre, { idMembre, nom: nomComplet }]));
}
