import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire } from './colonnes';

export class OperateurMobileMoney extends Model<InferAttributes<OperateurMobileMoney>, InferCreationAttributes<OperateurMobileMoney>> {
  declare idOperateur: CreationOptional<string>;
  declare code: string;
  declare nom: string;
  declare couleurMarque: CreationOptional<string | null>;
  declare logoUrl: CreationOptional<string | null>;
  declare dateCreation: CreationOptional<Date>;
  declare dateModification: CreationOptional<Date>;
}

export function initialiserOperateurMobileMoney(sequelize: Sequelize): void {
  OperateurMobileMoney.init(
    {
      idOperateur: clePrimaire('idOperateur'),
      code: { type: DataTypes.STRING(30), allowNull: false },
      nom: { type: DataTypes.STRING(60), allowNull: false },
      couleurMarque: DataTypes.CHAR(7),
      logoUrl: DataTypes.STRING(255),
      dateCreation: DataTypes.DATE(3),
      dateModification: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'operateursMobileMoney' },
  );
}
