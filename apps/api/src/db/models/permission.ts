import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire } from './colonnes';

export class Permission extends Model<InferAttributes<Permission>, InferCreationAttributes<Permission>> {
  declare idPermission: CreationOptional<string>;
  declare code: string;
  declare module: string;
  declare libelle: string;
  declare dateCreation: CreationOptional<Date>;
  declare dateModification: CreationOptional<Date>;
}

export function initialiserPermission(sequelize: Sequelize): void {
  Permission.init(
    {
      idPermission: clePrimaire('idPermission'),
      code: { type: DataTypes.STRING(60), allowNull: false },
      module: { type: DataTypes.STRING(40), allowNull: false },
      libelle: { type: DataTypes.STRING(160), allowNull: false },
      dateCreation: DataTypes.DATE(3),
      dateModification: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'permissions' },
  );
}
