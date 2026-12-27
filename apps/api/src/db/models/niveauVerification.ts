import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire } from './colonnes';

export class NiveauVerification extends Model<InferAttributes<NiveauVerification>, InferCreationAttributes<NiveauVerification>> {
  declare idNiveauVerification: CreationOptional<string>;
  declare niveau: number;
  declare libelle: string;
  declare conditions: string;
  declare plafondAchatJourUsd: string;
  declare plafondRetraitJourUsdt: string;
  declare dateCreation: CreationOptional<Date>;
  declare dateModification: CreationOptional<Date>;
}

export function initialiserNiveauVerification(sequelize: Sequelize): void {
  NiveauVerification.init(
    {
      idNiveauVerification: clePrimaire('idNiveauVerification'),
      niveau: { type: DataTypes.TINYINT.UNSIGNED, allowNull: false },
      libelle: { type: DataTypes.STRING(60), allowNull: false },
      conditions: { type: DataTypes.STRING(255), allowNull: false },
      plafondAchatJourUsd: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
      plafondRetraitJourUsdt: { type: DataTypes.DECIMAL(36, 18), allowNull: false },
      dateCreation: DataTypes.DATE(3),
      dateModification: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'niveauxVerification' },
  );
}
