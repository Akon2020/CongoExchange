import { MembreEquipe, Permission, Role, RolePermission } from '../../db/models';
import { ErreurMetier } from '../../lib/erreurs';

export type Niveau = 'complet' | 'lecture';

export interface Autorisations {
  idMembre: string;
  codeRole: string;
  /** Code de permission vers niveau accordé. */
  permissions: Record<string, Niveau>;
}

export class ServicePermissions {
  /** Relu à chaque requête : un changement de rôle ou une suspension s'applique aussitôt. */
  async lire(idMembre: string): Promise<Autorisations> {
    const membre = await MembreEquipe.findByPk(idMembre, { attributes: ['idMembre', 'idRole', 'statut'] });
    if (membre?.statut !== 'actif') {
      throw new ErreurMetier(401, 'SESSION_EXPIREE', 'Votre session a expiré. Reconnectez-vous.');
    }
    const role = await Role.findByPk(membre.idRole, { rejectOnEmpty: true });
    return { idMembre, codeRole: role.code, permissions: await this.duRole(membre.idRole) };
  }

  async duRole(idRole: string): Promise<Record<string, Niveau>> {
    const accords = await RolePermission.findAll({ where: { idRole } });
    const permissions = await Permission.findAll({
      where: { idPermission: accords.map(({ idPermission }) => idPermission) },
      order: [['idPermission', 'ASC']],
    });
    const niveaux = new Map(accords.map(({ idPermission, niveau }) => [idPermission, niveau]));
    return Object.fromEntries(
      permissions.map(({ idPermission, code }) => [code, niveaux.get(idPermission) ?? 'lecture']),
    );
  }

  accorde({ permissions }: Autorisations, code: string, niveau: Niveau): boolean {
    const accorde = permissions[code];
    return accorde === 'complet' || (accorde === 'lecture' && niveau === 'lecture');
  }

  verifier(autorisations: Autorisations, code: string, niveau: Niveau): void {
    if (!this.accorde(autorisations, code, niveau)) {
      throw new ErreurMetier(403, 'PERMISSION_REFUSEE', "Votre rôle ne permet pas d'effectuer cette action.");
    }
  }
}
