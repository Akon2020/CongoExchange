import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { identifiant } from './colonnes';

export class DetailRetrait extends Model<
  InferAttributes<DetailRetrait>,
  InferCreationAttributes<DetailRetrait>
> {
  declare idOperation: string;
  declare adresseDestination: string;
  declare idAdresseEnregistree: CreationOptional<string | null>;
  declare dateConfirmationCode: CreationOptional<Date | null>;
  declare exigeSuperAdmin: CreationOptional<boolean>;
  declare idMembreValidation1: CreationOptional<string | null>;
  declare dateValidation1: CreationOptional<Date | null>;
  declare idMembreValidation2: CreationOptional<string | null>;
  declare dateValidation2: CreationOptional<Date | null>;
  declare txid: CreationOptional<string | null>;
  declare dateDiffusion: CreationOptional<Date | null>;
}

export function initialiserDetailRetrait(sequelize: Sequelize): void {
  DetailRetrait.init(
    {
      idOperation: { ...identifiant('idOperation'), primaryKey: true },
      adresseDestination: { type: DataTypes.STRING(128), allowNull: false },
      idAdresseEnregistree: identifiant('idAdresseEnregistree'),
      dateConfirmationCode: DataTypes.DATE(3),
      exigeSuperAdmin: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      idMembreValidation1: identifiant('idMembreValidation1'),
      dateValidation1: DataTypes.DATE(3),
      idMembreValidation2: identifiant('idMembreValidation2'),
      dateValidation2: DataTypes.DATE(3),
      txid: DataTypes.STRING(128),
      dateDiffusion: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'detailsRetraits', timestamps: false },
  );
}
