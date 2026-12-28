import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire } from './colonnes';

export class TachePlanifiee extends Model<InferAttributes<TachePlanifiee>, InferCreationAttributes<TachePlanifiee>> {
  declare idTachePlanifiee: CreationOptional<string>;
  declare code: string;
  declare description: string;
  declare frequence: string;
  declare estActive: CreationOptional<boolean>;
  declare dateCreation: CreationOptional<Date>;
  declare dateModification: CreationOptional<Date>;
}

export function initialiserTachePlanifiee(sequelize: Sequelize): void {
  TachePlanifiee.init(
    {
      idTachePlanifiee: clePrimaire('idTachePlanifiee'),
      code: { type: DataTypes.STRING(60), allowNull: false },
      description: { type: DataTypes.STRING(160), allowNull: false },
      frequence: { type: DataTypes.STRING(60), allowNull: false },
      estActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
      dateCreation: DataTypes.DATE(3),
      dateModification: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'tachesPlanifiees' },
  );
}
