import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire, identifiant } from './colonnes';

export class Parrainage extends Model<InferAttributes<Parrainage>, InferCreationAttributes<Parrainage>> {
  declare idParrainage: CreationOptional<string>;
  declare idParrain: string;
  declare idFilleul: string;
  declare montantGain: string;
  declare statut: CreationOptional<'enAttente' | 'credite' | 'aExaminer' | 'annule'>;
  declare dateCredit: CreationOptional<Date | null>;
  declare dateCreation: CreationOptional<Date>;
  declare dateModification: CreationOptional<Date>;
}

export function initialiserParrainage(sequelize: Sequelize): void {
  Parrainage.init(
    {
      idParrainage: clePrimaire('idParrainage'),
      idParrain: identifiant('idParrain'),
      idFilleul: identifiant('idFilleul'),
      montantGain: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
      statut: { type: DataTypes.ENUM('enAttente', 'credite', 'aExaminer', 'annule'), allowNull: false, defaultValue: 'enAttente' },
      dateCredit: DataTypes.DATE(3),
      dateCreation: DataTypes.DATE(3),
      dateModification: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'parrainages' },
  );
}
