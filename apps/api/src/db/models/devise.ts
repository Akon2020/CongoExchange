import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire } from './colonnes';

export class Devise extends Model<InferAttributes<Devise>, InferCreationAttributes<Devise>> {
  declare idDevise: CreationOptional<string>;
  declare code: string;
  declare nom: string;
  declare symbole: string;
  declare decimales: CreationOptional<number>;
  declare estActive: CreationOptional<boolean>;
  declare dateCreation: CreationOptional<Date>;
  declare dateModification: CreationOptional<Date>;
}

export function initialiserDevise(sequelize: Sequelize): void {
  Devise.init(
    {
      idDevise: clePrimaire('idDevise'),
      code: { type: DataTypes.CHAR(3), allowNull: false },
      nom: { type: DataTypes.STRING(60), allowNull: false },
      symbole: { type: DataTypes.STRING(8), allowNull: false },
      decimales: { type: DataTypes.TINYINT.UNSIGNED, allowNull: false, defaultValue: 2 },
      estActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
      dateCreation: DataTypes.DATE(3),
      dateModification: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'devises' },
  );
}
