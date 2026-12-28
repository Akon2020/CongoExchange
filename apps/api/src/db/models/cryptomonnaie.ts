import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire } from './colonnes';

export class Cryptomonnaie extends Model<InferAttributes<Cryptomonnaie>, InferCreationAttributes<Cryptomonnaie>> {
  declare idCrypto: CreationOptional<string>;
  declare symbole: string;
  declare nom: string;
  declare decimales: CreationOptional<number>;
  declare achatActif: CreationOptional<boolean>;
  declare venteActive: CreationOptional<boolean>;
  declare depotActif: CreationOptional<boolean>;
  declare retraitActif: CreationOptional<boolean>;
  declare ordreAffichage: CreationOptional<number>;
  declare identifiantCours: CreationOptional<string | null>;
  declare dateCreation: CreationOptional<Date>;
  declare dateModification: CreationOptional<Date>;
}

export function initialiserCryptomonnaie(sequelize: Sequelize): void {
  Cryptomonnaie.init(
    {
      idCrypto: clePrimaire('idCrypto'),
      symbole: { type: DataTypes.STRING(10), allowNull: false },
      nom: { type: DataTypes.STRING(60), allowNull: false },
      decimales: { type: DataTypes.TINYINT.UNSIGNED, allowNull: false, defaultValue: 6 },
      achatActif: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      venteActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      depotActif: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      retraitActif: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      ordreAffichage: { type: DataTypes.SMALLINT.UNSIGNED, allowNull: false, defaultValue: 0 },
      identifiantCours: DataTypes.STRING(60),
      dateCreation: DataTypes.DATE(3),
      dateModification: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'cryptomonnaies' },
  );
}
