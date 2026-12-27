import { Op, type Sequelize, type Transaction } from 'sequelize';
import { InvitationEquipe, MembreEquipe, Role } from '../../db/models';
import { jetonAleatoire, sha256 } from '../../lib/chiffrement';
import { ErreurMetier } from '../../lib/erreurs';
import type { InfosRequete } from '../../lib/requete';
import { transactionTracee } from '../../lib/transaction';
import type { ServiceAudit } from '../audit/audit.service';
import type { ServiceConfiguration } from '../configuration/configuration.service';
import type { Messagerie } from '../notifications/messagerie';

const HEURE_MS = 3_600_000;

const introuvable = () =>
  new ErreurMetier(404, 'RESSOURCE_INTROUVABLE', 'Cette invitation est introuvable ou déjà traitée.');
const expiree = () =>
  new ErreurMetier(410, 'INVITATION_EXPIREE', 'Cette invitation a expiré ou a déjà été utilisée.');

/** Seule voie de création d'un compte de l'équipe. */
export class ServiceInvitations {
  constructor(
    private readonly sequelize: Sequelize,
    private readonly configuration: ServiceConfiguration,
    private readonly messagerie: Messagerie,
    private readonly audit: ServiceAudit,
    private readonly urlWeb: string,
  ) {}

  private lien = (jeton: string) => `${this.urlWeb}/admin/rejoindre#jeton=${jeton}`;

  private async dateExpiration(): Promise<Date> {
    const heures = await this.configuration.lire('invitations.dureeValiditeHeures');
    return new Date(Date.now() + heures * HEURE_MS);
  }

  async inviter(
    donnees: { email: string; nomComplet: string; codeRole: string },
    idMembreInvitant: string,
    infos: InfosRequete,
  ): Promise<{ idInvitation: string; emailEnvoye: boolean }> {
    const jeton = jetonAleatoire();
    const dateExpiration = await this.dateExpiration();
    const invitation = await transactionTracee(this.sequelize, async (transaction) => {
      const role = await Role.findOne({ where: { code: donnees.codeRole }, transaction });
      if (!role) {
        return new ErreurMetier(422, 'VALIDATION_ECHOUEE', 'Certaines informations sont invalides.', {
          details: { champs: { codeRole: ['Ce rôle est inconnu'] } },
        });
      }
      const { email, nomComplet } = donnees;
      if ((await MembreEquipe.count({ where: { email }, transaction })) > 0) {
        return new ErreurMetier(409, 'EMAIL_DEJA_UTILISE', "Cet email appartient déjà à un membre de l'équipe.");
      }
      await InvitationEquipe.update(
        { statut: 'revoquee' },
        { where: { email, statut: 'envoyee' }, transaction },
      );
      const invitation = await InvitationEquipe.create(
        { email, nomComplet, idRole: role.idRole, jetonHash: sha256(jeton), idMembreInvitant, dateExpiration },
        { transaction },
      );
      await this.tracer('invitation.envoyee', invitation, idMembreInvitant, infos, transaction, {
        role: role.code,
      });
      return invitation;
    });
    return { idInvitation: invitation.idInvitation, emailEnvoye: await this.envoyer(invitation, jeton) };
  }

  async renvoyer(idInvitation: string, idMembre: string, infos: InfosRequete): Promise<boolean> {
    const jeton = jetonAleatoire();
    const dateExpiration = await this.dateExpiration();
    const invitation = await transactionTracee(this.sequelize, async (transaction) => {
      const invitation = await this.enAttente(idInvitation, transaction);
      if (!invitation) return introuvable();
      await invitation.update({ jetonHash: sha256(jeton), dateExpiration }, { transaction });
      await this.tracer('invitation.renvoyee', invitation, idMembre, infos, transaction);
      return invitation;
    });
    return this.envoyer(invitation, jeton);
  }

  async annuler(idInvitation: string, idMembre: string, infos: InfosRequete): Promise<void> {
    await transactionTracee(this.sequelize, async (transaction) => {
      const invitation = await this.enAttente(idInvitation, transaction);
      if (!invitation) return introuvable();
      await invitation.update({ statut: 'revoquee' }, { transaction });
      return this.tracer('invitation.annulee', invitation, idMembre, infos, transaction);
    });
  }

  /** Invitations sans réponse, expirées comprises : elles peuvent être renvoyées. */
  async lister() {
    const invitations = await InvitationEquipe.findAll({
      where: { statut: 'envoyee' },
      order: [['idInvitation', 'DESC']],
    });
    const roles = new Map((await Role.findAll()).map((role) => [role.idRole, role]));
    return invitations.map(({ idInvitation, email, nomComplet, idRole, dateExpiration, dateCreation }) => ({
      idInvitation,
      email,
      nomComplet,
      codeRole: roles.get(idRole)?.code ?? '',
      nomRole: roles.get(idRole)?.nom ?? '',
      estExpiree: dateExpiration.getTime() <= Date.now(),
      dateExpiration,
      dateCreation,
    }));
  }

  /** Contenu de l'écran « Rejoindre l'équipe ». */
  async consulter(jeton: string) {
    const invitation = await InvitationEquipe.findOne({ where: this.valable(jeton) });
    if (!invitation) throw expiree();
    const [role, invitant] = await Promise.all([
      Role.findByPk(invitation.idRole, { rejectOnEmpty: true }),
      MembreEquipe.findByPk(invitation.idMembreInvitant, { rejectOnEmpty: true }),
    ]);
    return {
      email: invitation.email,
      nomComplet: invitation.nomComplet,
      nomRole: role.nom,
      nomInvitant: invitant.nomComplet,
    };
  }

  /** Crée le compte. Il reste « invité » jusqu'à l'activation de la validation en deux étapes. */
  async accepter(jeton: string, motDePasseHash: string, infos: InfosRequete): Promise<MembreEquipe> {
    return transactionTracee(this.sequelize, async (transaction) => {
      const invitation = await InvitationEquipe.findOne({
        where: this.valable(jeton),
        transaction,
        lock: transaction.LOCK.UPDATE,
      });
      if (!invitation) return expiree();
      const { email, nomComplet, idRole, idMembreInvitant } = invitation;
      // Le premier Super administrateur existe déjà : il s'invite lui-même (commande creerSuperAdmin).
      const membre = invitation.idMembreCree
        ? await MembreEquipe.findByPk(invitation.idMembreCree, { transaction, rejectOnEmpty: true })
        : await MembreEquipe.create({ email, nomComplet, idRole, idMembreInvitant }, { transaction });
      await membre.update({ motDePasseHash }, { transaction });
      await invitation.update(
        { statut: 'acceptee', dateAcceptation: new Date(), idMembreCree: membre.idMembre },
        { transaction },
      );
      await this.tracer('invitation.acceptee', invitation, membre.idMembre, infos, transaction);
      return membre;
    });
  }

  /** Première mise en service. Renvoie le lien, à ouvrir par la personne concernée. */
  async inviterPremierSuperAdmin(email: string, nomComplet: string): Promise<string> {
    const jeton = jetonAleatoire();
    const dateExpiration = await this.dateExpiration();
    return transactionTracee(this.sequelize, async (transaction) => {
      const role = await Role.findOne({
        where: { code: 'superAdministrateur' },
        transaction,
        lock: transaction.LOCK.UPDATE,
        rejectOnEmpty: true,
      });
      const membres = await MembreEquipe.findAll({ transaction });
      const existant = membres.find((membre) => membre.email === email);
      // Tant que personne n'a terminé son activation, la commande peut être relancée pour le même email.
      if (membres.length > (existant ? 1 : 0) || (existant && existant.statut !== 'invite')) {
        return new ErreurMetier(409, 'EQUIPE_EXISTANTE', "L'équipe existe déjà : invitez depuis le back-office.");
      }
      const membre =
        existant ??
        (await MembreEquipe.create({ email, nomComplet, idRole: role.idRole }, { transaction }));
      const { idMembre } = membre;
      await InvitationEquipe.update(
        { statut: 'revoquee' },
        { where: { email, statut: 'envoyee' }, transaction },
      );
      const invitation = await InvitationEquipe.create(
        {
          email,
          nomComplet,
          idRole: role.idRole,
          jetonHash: sha256(jeton),
          idMembreInvitant: idMembre,
          idMembreCree: idMembre,
          dateExpiration,
        },
        { transaction },
      );
      await this.audit.enregistrer(
        {
          acteur: { type: 'systeme' },
          action: 'invitation.premierSuperAdministrateur',
          entite: 'invitationsEquipe',
          idEntite: invitation.idInvitation,
        },
        transaction,
      );
      return this.lien(jeton);
    });
  }

  private valable(jeton: string) {
    return {
      jetonHash: sha256(jeton),
      statut: 'envoyee' as const,
      dateExpiration: { [Op.gt]: new Date() },
    };
  }

  private enAttente(idInvitation: string, transaction: Transaction) {
    return InvitationEquipe.findOne({
      where: { idInvitation, statut: 'envoyee' },
      transaction,
      lock: transaction.LOCK.UPDATE,
    });
  }

  private async envoyer(invitation: InvitationEquipe, jeton: string): Promise<boolean> {
    const [role, invitant, langue, heures] = await Promise.all([
      Role.findByPk(invitation.idRole, { rejectOnEmpty: true }),
      MembreEquipe.findByPk(invitation.idMembreInvitant, { rejectOnEmpty: true }),
      this.configuration.lire('affichage.langueDefaut'),
      this.configuration.lire('invitations.dureeValiditeHeures'),
    ]);
    return this.messagerie.envoyer({
      modele: 'invitationEquipe',
      destinataire: invitation.email,
      langue,
      variables: {
        prenom: invitation.nomComplet,
        invitant: invitant.nomComplet,
        role: role.nom,
        lien: this.lien(jeton),
        heures: String(heures),
      },
    });
  }

  private tracer(
    action: string,
    { idInvitation }: InvitationEquipe,
    idMembre: string,
    infos: InfosRequete,
    transaction: Transaction,
    apres?: Record<string, unknown>,
  ): Promise<void> {
    return this.audit.enregistrer(
      {
        acteur: { type: 'membre', id: idMembre },
        action,
        entite: 'invitationsEquipe',
        idEntite: idInvitation,
        apres,
        infos,
      },
      transaction,
    );
  }
}
