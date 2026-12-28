import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire, identifiant } from './colonnes';

export class Favori extends Model<InferAttributes<Favori>, InferCreationAttributes<Favori>> {
  declare idFavori: CreationOptional<string>;
  declare idUtilisateur: string;
  declare idCrypto: string;
  declare dateCreation: CreationOptional<Date>;
}

export function initialiserFavori(sequelize: Sequelize): void {
  Favori.init(
    {
      idFavori: clePrimaire('idFavori'),
      idUtilisateur: identifiant('idUtilisateur'),
      idCrypto: identifiant('idCrypto'),
      dateCreation: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'favoris', updatedAt: false },
  );
}
