import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire } from './colonnes';

export class Role extends Model<InferAttributes<Role>, InferCreationAttributes<Role>> {
  declare idRole: CreationOptional<string>;
  declare code: string;
  declare nom: string;
  declare description: string;
  declare estSysteme: CreationOptional<boolean>;
  declare dateCreation: CreationOptional<Date>;
  declare dateModification: CreationOptional<Date>;
}

export function initialiserRole(sequelize: Sequelize): void {
  Role.init(
    {
      idRole: clePrimaire('idRole'),
      code: { type: DataTypes.STRING(40), allowNull: false },
      nom: { type: DataTypes.STRING(80), allowNull: false },
      description: { type: DataTypes.STRING(255), allowNull: false },
      estSysteme: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
      dateCreation: DataTypes.DATE(3),
      dateModification: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'roles' },
  );
}
