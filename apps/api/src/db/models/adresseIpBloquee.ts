import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire, identifiant } from './colonnes';

export class AdresseIpBloquee extends Model<InferAttributes<AdresseIpBloquee>, InferCreationAttributes<AdresseIpBloquee>> {
  declare idBlocageIp: CreationOptional<string>;
  declare adresseIp: string;
  declare motif: 'forceBrute' | 'limiteDepassee' | 'manuel';
  declare idMembre: CreationOptional<string | null>;
  declare dateExpiration: CreationOptional<Date | null>;
  declare dateDeblocage: CreationOptional<Date | null>;
  declare dateCreation: CreationOptional<Date>;
}

export function initialiserAdresseIpBloquee(sequelize: Sequelize): void {
  AdresseIpBloquee.init(
    {
      idBlocageIp: clePrimaire('idBlocageIp'),
      adresseIp: { type: DataTypes.STRING(45), allowNull: false },
      motif: { type: DataTypes.ENUM('forceBrute', 'limiteDepassee', 'manuel'), allowNull: false },
      idMembre: identifiant('idMembre'),
      dateExpiration: DataTypes.DATE(3),
      dateDeblocage: DataTypes.DATE(3),
      dateCreation: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'adressesIpBloquees', updatedAt: false },
  );
}
