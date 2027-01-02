import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire } from './colonnes';

export class ReponseType extends Model<InferAttributes<ReponseType>, InferCreationAttributes<ReponseType>> {
  declare idReponseType: CreationOptional<string>;
  declare titre: string;
  declare contenu: string;
  declare categorie: CreationOptional<string | null>;
  declare estActive: CreationOptional<boolean>;
  declare dateCreation: CreationOptional<Date>;
  declare dateModification: CreationOptional<Date>;
}

export function initialiserReponseType(sequelize: Sequelize): void {
  ReponseType.init(
    {
      idReponseType: clePrimaire('idReponseType'),
      titre: { type: DataTypes.STRING(120), allowNull: false },
      contenu: { type: DataTypes.TEXT, allowNull: false },
      categorie: DataTypes.STRING(40),
      estActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
      dateCreation: DataTypes.DATE(3),
      dateModification: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'reponsesTypes' },
  );
}
