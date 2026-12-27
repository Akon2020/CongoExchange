import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire, identifiant } from './colonnes';

export class AdresseReserve extends Model<InferAttributes<AdresseReserve>, InferCreationAttributes<AdresseReserve>> {
  declare idAdresseReserve: CreationOptional<string>;
  declare idCryptoReseau: string;
  declare adresse: string;
  declare libelle: string;
  declare estActive: CreationOptional<boolean>;
  declare dateDerniereVerification: CreationOptional<Date | null>;
  declare dateCreation: CreationOptional<Date>;
  declare dateModification: CreationOptional<Date>;
}

export function initialiserAdresseReserve(sequelize: Sequelize): void {
  AdresseReserve.init(
    {
      idAdresseReserve: clePrimaire('idAdresseReserve'),
      idCryptoReseau: identifiant('idCryptoReseau'),
      adresse: { type: DataTypes.STRING(128), allowNull: false },
      libelle: { type: DataTypes.STRING(80), allowNull: false },
      estActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
      dateDerniereVerification: DataTypes.DATE(3),
      dateCreation: DataTypes.DATE(3),
      dateModification: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'adressesReserve' },
  );
}
