import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire, identifiant } from './colonnes';

export class CryptoReseau extends Model<InferAttributes<CryptoReseau>, InferCreationAttributes<CryptoReseau>> {
  declare idCryptoReseau: CreationOptional<string>;
  declare idCrypto: string;
  declare idReseau: string;
  declare adresseContrat: CreationOptional<string | null>;
  declare confirmationsRequises: number;
  declare depotMinimum: string;
  declare fraisRetraitReseau: string;
  declare estActif: CreationOptional<boolean>;
  declare dateCreation: CreationOptional<Date>;
  declare dateModification: CreationOptional<Date>;
}

export function initialiserCryptoReseau(sequelize: Sequelize): void {
  CryptoReseau.init(
    {
      idCryptoReseau: clePrimaire('idCryptoReseau'),
      idCrypto: identifiant('idCrypto'),
      idReseau: identifiant('idReseau'),
      adresseContrat: DataTypes.STRING(128),
      confirmationsRequises: { type: DataTypes.SMALLINT.UNSIGNED, allowNull: false },
      depotMinimum: { type: DataTypes.DECIMAL(36, 18), allowNull: false },
      fraisRetraitReseau: { type: DataTypes.DECIMAL(36, 18), allowNull: false },
      estActif: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      dateCreation: DataTypes.DATE(3),
      dateModification: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'cryptoReseaux' },
  );
}
