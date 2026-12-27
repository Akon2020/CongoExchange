import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire, identifiant } from './colonnes';

export class RolePermission extends Model<InferAttributes<RolePermission>, InferCreationAttributes<RolePermission>> {
  declare idRolePermission: CreationOptional<string>;
  declare idRole: string;
  declare idPermission: string;
  declare niveau: CreationOptional<'complet' | 'lecture'>;
  declare dateCreation: CreationOptional<Date>;
}

export function initialiserRolePermission(sequelize: Sequelize): void {
  RolePermission.init(
    {
      idRolePermission: clePrimaire('idRolePermission'),
      idRole: identifiant('idRole'),
      idPermission: identifiant('idPermission'),
      niveau: { type: DataTypes.ENUM('complet', 'lecture'), allowNull: false, defaultValue: 'complet' },
      dateCreation: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'rolesPermissions', updatedAt: false },
  );
}
