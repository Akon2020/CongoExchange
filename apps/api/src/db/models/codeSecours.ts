import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire, identifiant } from './colonnes';

export class CodeSecours extends Model<InferAttributes<CodeSecours>, InferCreationAttributes<CodeSecours>> {
  declare idCodeSecours: CreationOptional<string>;
  declare idUtilisateur: CreationOptional<string | null>;
  declare idMembre: CreationOptional<string | null>;
  declare codeHash: string;
  declare dateUtilisation: CreationOptional<Date | null>;
  declare dateCreation: CreationOptional<Date>;
}

export function initialiserCodeSecours(sequelize: Sequelize): void {
  CodeSecours.init(
    {
      idCodeSecours: clePrimaire('idCodeSecours'),
      idUtilisateur: identifiant('idUtilisateur'),
      idMembre: identifiant('idMembre'),
      codeHash: { type: DataTypes.CHAR(64), allowNull: false },
      dateUtilisation: DataTypes.DATE(3),
      dateCreation: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'codesSecours', updatedAt: false },
  );
}
