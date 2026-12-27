import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire } from './colonnes';

export class Reseau extends Model<InferAttributes<Reseau>, InferCreationAttributes<Reseau>> {
  declare idReseau: CreationOptional<string>;
  declare code: string;
  declare nom: string;
  declare urlExplorateur: CreationOptional<string | null>;
  declare dateCreation: CreationOptional<Date>;
  declare dateModification: CreationOptional<Date>;
}

export function initialiserReseau(sequelize: Sequelize): void {
  Reseau.init(
    {
      idReseau: clePrimaire('idReseau'),
      code: { type: DataTypes.STRING(20), allowNull: false },
      nom: { type: DataTypes.STRING(60), allowNull: false },
      urlExplorateur: DataTypes.STRING(255),
      dateCreation: DataTypes.DATE(3),
      dateModification: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'reseaux' },
  );
}
