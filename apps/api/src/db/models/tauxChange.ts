import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire, identifiant } from './colonnes';

export class TauxChange extends Model<InferAttributes<TauxChange>, InferCreationAttributes<TauxChange>> {
  declare idTauxChange: CreationOptional<string>;
  declare idDevise: string;
  declare unitesParUsd: string;
  declare source: CreationOptional<'manuel' | 'fournisseur'>;
  declare dateEffet: Date;
  declare idMembreAuteur: CreationOptional<string | null>;
  declare dateCreation: CreationOptional<Date>;
}

export function initialiserTauxChange(sequelize: Sequelize): void {
  TauxChange.init(
    {
      idTauxChange: clePrimaire('idTauxChange'),
      idDevise: identifiant('idDevise'),
      unitesParUsd: { type: DataTypes.DECIMAL(18, 6), allowNull: false },
      source: { type: DataTypes.ENUM('manuel', 'fournisseur'), allowNull: false, defaultValue: 'manuel' },
      dateEffet: { type: DataTypes.DATE(3), allowNull: false },
      idMembreAuteur: identifiant('idMembreAuteur'),
      dateCreation: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'tauxChange', updatedAt: false },
  );
}
