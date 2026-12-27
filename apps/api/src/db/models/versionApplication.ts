import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire } from './colonnes';

export class VersionApplication extends Model<InferAttributes<VersionApplication>, InferCreationAttributes<VersionApplication>> {
  declare idVersionApplication: CreationOptional<string>;
  declare application: 'api' | 'web' | 'android' | 'ios';
  declare numeroVersion: string;
  declare commit: CreationOptional<string | null>;
  declare statut: CreationOptional<'deployee' | 'annulee'>;
  declare notes: CreationOptional<string | null>;
  declare dateDeploiement: Date;
  declare dateCreation: CreationOptional<Date>;
}

export function initialiserVersionApplication(sequelize: Sequelize): void {
  VersionApplication.init(
    {
      idVersionApplication: clePrimaire('idVersionApplication'),
      application: { type: DataTypes.ENUM('api', 'web', 'android', 'ios'), allowNull: false },
      numeroVersion: { type: DataTypes.STRING(20), allowNull: false },
      commit: DataTypes.STRING(40),
      statut: { type: DataTypes.ENUM('deployee', 'annulee'), allowNull: false, defaultValue: 'deployee' },
      notes: DataTypes.TEXT,
      dateDeploiement: { type: DataTypes.DATE(3), allowNull: false },
      dateCreation: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'versionsApplications', updatedAt: false },
  );
}
