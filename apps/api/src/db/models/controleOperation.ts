import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire, identifiant } from './colonnes';

export class ControleOperation extends Model<
  InferAttributes<ControleOperation>,
  InferCreationAttributes<ControleOperation>
> {
  declare idControleOperation: CreationOptional<string>;
  declare idOperation: string;
  declare code: string;
  declare libelle: string;
  declare estValide: CreationOptional<boolean>;
  declare idMembre: CreationOptional<string | null>;
  declare dateCreation: CreationOptional<Date>;
  declare dateModification: CreationOptional<Date>;
}

export function initialiserControleOperation(sequelize: Sequelize): void {
  ControleOperation.init(
    {
      idControleOperation: clePrimaire('idControleOperation'),
      idOperation: identifiant('idOperation'),
      code: { type: DataTypes.STRING(40), allowNull: false },
      libelle: { type: DataTypes.STRING(160), allowNull: false },
      estValide: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      idMembre: identifiant('idMembre'),
      dateCreation: DataTypes.DATE(3),
      dateModification: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'controlesOperations' },
  );
}
