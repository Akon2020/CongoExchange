import { Op, type Sequelize, type Transaction } from 'sequelize';
import { MembreEquipe, Permission, PreferenceNotificationEquipe, Role, Session } from '../../db/models';
import { ErreurMetier } from '../../lib/erreurs';
import { masquerEmail } from '../../lib/masquage';
import type { InfosRequete } from '../../lib/requete';
import { transactionTracee } from '../../lib/transaction';
import type { ServiceAudit } from '../audit/audit.service';
import type { ServiceDoubleAuthentification } from '../auth/doubleAuthentification.service';
import type { ServiceSessions } from '../auth/sessions.service';
import type { ServiceConfiguration } from '../configuration/configuration.service';
import type { ServicePermissions } from './permissions.service';

const SUPER_ADMINISTRATEUR = 'superAdministrateur';

/** Canaux actifs tant que le membre n'a rien choisi : ceux de l'écran « Mon profil ». */
const PREFERENCES_PAR_DEFAUT = {
  nouvelOrdre: { parApplication: true, parEmail: false, parWhatsapp: false },
  ordreEnRetard: { parApplication: false, parEmail: true, parWhatsapp: true },
  resumeQuotidien: { parApplication: false, parEmail: false, parWhatsapp: false },
};
export const CODES_PREFERENCES = ['nouvelOrdre', 'ordreEnRetard', 'resumeQuotidien'] as const;

export interface PreferenceEquipe {
  code: (typeof CODES_PREFERENCES)[number];
  parApplication: boolean;
  parEmail: boolean;
  parWhatsapp: boolean;
}

export type ActionMembre = 'suspendre' | 'reactiver' | 'desactiver' | 'reinitialiserTotp';

interface ContexteAction {
  idAuteur: string;
  motif?: string;
  infos: InfosRequete;
}

export class ServiceMembres {
  constructor(
    private readonly sequelize: Sequelize,
    private readonly configuration: ServiceConfiguration,
    private readonly permissions: ServicePermissions,
    private readonly sessions: ServiceSessions,
    private readonly doubleAuthentification: ServiceDoubleAuthentification,
    private readonly audit: ServiceAudit,
  ) {}

  async lister() {
    const [membres, roles, sessions] = await Promise.all([
      MembreEquipe.findAll({ order: [['nomComplet', 'ASC']] }),
      Role.findAll(),
      Session.findAll({
        attributes: ['idMembre', 'dateDerniereActivite'],
        where: { idMembre: { [Op.ne]: null }, dateRevocation: null },
        order: [['dateDerniereActivite', 'ASC']],
      }),
    ]);
    const parId = new Map(roles.map((role) => [role.idRole, role]));
    const activites = new Map(sessions.map((s) => [s.idMembre, s.dateDerniereActivite]));
    return membres.map((membre) => ({
      idMembre: membre.idMembre,
      nomComplet: membre.nomComplet,
      emailMasque: masquerEmail(membre.email),
      codeRole: parId.get(membre.idRole)?.code ?? '',
      nomRole: parId.get(membre.idRole)?.nom ?? '',
      statut: membre.statut,
      doubleAuthentificationActive: membre.dateActivationTotp !== null,
      dateDerniereActivite: activites.get(membre.idMembre) ?? membre.dateDerniereConnexion,
    }));
  }

  /** Matrice des rôles : permissions dans l'ordre d'affichage, et niveau accordé à chaque rôle. */
  async listerRoles() {
    const [roles, permissions] = await Promise.all([
      Role.findAll({ order: [['idRole', 'ASC']] }),
      Permission.findAll({ order: [['idPermission', 'ASC']] }),
    ]);
    return {
      permissions: permissions.map(({ code, module, libelle }) => ({ code, module, libelle })),
      roles: await Promise.all(
        roles.map(async ({ idRole, code, nom, description }) => ({
          code,
          nom,
          description,
          permissions: await this.permissions.duRole(idRole),
        })),
      ),
    };
  }

  async changerRole(idMembre: string, codeRole: string, contexte: ContexteAction): Promise<void> {
    await this.modifier(idMembre, contexte, async (membre, ancienRole, transaction) => {
      const role = await Role.findOne({ where: { code: codeRole }, transaction });
      if (!role) {
        throw new ErreurMetier(422, 'VALIDATION_ECHOUEE', 'Certaines informations sont invalides.', {
          details: { champs: { codeRole: ['Ce rôle est inconnu'] } },
        });
      }
      await membre.update({ idRole: role.idRole }, { transaction });
      return { action: 'membre.roleModifie', avant: { role: ancienRole }, apres: { role: role.code } };
    });
  }

  async agir(idMembre: string, action: ActionMembre, contexte: ContexteAction): Promise<void> {
    await this.modifier(idMembre, contexte, async (membre, _role, transaction) => {
      const titulaire = { type: 'equipe', id: idMembre } as const;
      const avant = { statut: membre.statut };
      if (action === 'reinitialiserTotp') {
        await this.doubleAuthentification.desactiver(titulaire, membre, transaction);
        await this.sessions.revoquer(titulaire, {}, transaction);
        return { action: 'membre.totpReinitialise' };
      }
      const attendus = { suspendre: ['actif'], reactiver: ['suspendu'], desactiver: ['actif', 'suspendu', 'invite'] };
      if (!attendus[action].includes(membre.statut)) {
        throw new ErreurMetier(409, 'STATUT_INCOMPATIBLE', "Le statut de ce membre ne permet pas cette action.");
      }
      const statut = ({ suspendre: 'suspendu', reactiver: 'actif', desactiver: 'desactive' } as const)[action];
      await membre.update({ statut }, { transaction });
      if (statut !== 'actif') await this.sessions.revoquer(titulaire, {}, transaction);
      const codes = { suspendre: 'suspendu', reactiver: 'reactive', desactiver: 'desactive' };
      return { action: `membre.${codes[action]}`, avant, apres: { statut } };
    });
  }

  async lireProfil(idMembre: string) {
    const membre = await MembreEquipe.findByPk(idMembre, { rejectOnEmpty: true });
    const role = await Role.findByPk(membre.idRole, { rejectOnEmpty: true });
    return {
      idMembre,
      nomComplet: membre.nomComplet,
      email: membre.email,
      telephone: membre.telephone,
      langue: membre.langue,
      theme: membre.theme,
      dateCreation: membre.dateCreation,
      role: { code: role.code, nom: role.nom },
      permissions: await this.permissions.duRole(membre.idRole),
      minutesInactivite: await this.configuration.lire('sessions.inactiviteEquipeMinutes'),
    };
  }

  async modifierProfil(
    idMembre: string,
    valeurs: Partial<Pick<MembreEquipe, 'nomComplet' | 'telephone' | 'langue' | 'theme'>>,
    infos: InfosRequete,
  ) {
    await this.sequelize.transaction(async (transaction) => {
      const membre = await MembreEquipe.findByPk(idMembre, { transaction, rejectOnEmpty: true });
      await membre.update(valeurs, { transaction });
      await this.audit.enregistrer(
        {
          acteur: { type: 'membre', id: idMembre },
          action: 'membre.profilModifie',
          entite: 'membresEquipe',
          idEntite: idMembre,
          apres: { champs: Object.keys(valeurs) },
          infos,
        },
        transaction,
      );
    });
    return this.lireProfil(idMembre);
  }

  async lirePreferences(idMembre: string): Promise<PreferenceEquipe[]> {
    const lignes = await PreferenceNotificationEquipe.findAll({ where: { idMembre } });
    return CODES_PREFERENCES.map((code) => {
      const choix = lignes.find((ligne) => ligne.code === code) ?? PREFERENCES_PAR_DEFAUT[code];
      const { parApplication, parEmail, parWhatsapp } = choix;
      return { code, parApplication, parEmail, parWhatsapp };
    });
  }

  async modifierPreferences(idMembre: string, preferences: PreferenceEquipe[]): Promise<PreferenceEquipe[]> {
    await PreferenceNotificationEquipe.bulkCreate(
      preferences.map((preference) => ({ ...preference, idMembre })),
      { updateOnDuplicate: ['parApplication', 'parEmail', 'parWhatsapp', 'dateModification'] },
    );
    return this.lirePreferences(idMembre);
  }

  /** Personne n'agit sur son propre compte, et il reste toujours un Super administrateur actif. */
  private async modifier(
    idMembre: string,
    { idAuteur, motif, infos }: ContexteAction,
    traitement: (
      membre: MembreEquipe,
      codeRole: string,
      transaction: Transaction,
    ) => Promise<{ action: string; avant?: Record<string, unknown>; apres?: Record<string, unknown> }>,
  ): Promise<void> {
    await transactionTracee(this.sequelize, async (transaction) => {
      if (idMembre === idAuteur) {
        return new ErreurMetier(403, 'ACTION_SUR_SOI', 'Un autre Super administrateur doit faire cette action.');
      }
      // Verrouillé en premier : deux actions simultanées ne peuvent pas retirer les deux derniers.
      const role = await Role.findOne({
        where: { code: SUPER_ADMINISTRATEUR },
        transaction,
        lock: transaction.LOCK.UPDATE,
        rejectOnEmpty: true,
      });
      const membre = await MembreEquipe.findByPk(idMembre, { transaction, lock: transaction.LOCK.UPDATE });
      if (!membre) return new ErreurMetier(404, 'RESSOURCE_INTROUVABLE', 'Ce membre est introuvable.');
      const { code } = await Role.findByPk(membre.idRole, { transaction, rejectOnEmpty: true });
      const trace = await traitement(membre, code, transaction);
      const restants = await MembreEquipe.count({
        where: { idRole: role.idRole, statut: 'actif' },
        transaction,
      });
      if (restants === 0) {
        throw new ErreurMetier(409, 'DERNIER_SUPER_ADMINISTRATEUR', 'Il doit rester un Super administrateur actif.');
      }
      await this.audit.enregistrer(
        {
          acteur: { type: 'membre', id: idAuteur },
          entite: 'membresEquipe',
          idEntite: idMembre,
          motif,
          infos,
          ...trace,
        },
        transaction,
      );
      return undefined;
    });
  }
}
