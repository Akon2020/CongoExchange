import {
  DataTypes,
  Model,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { identifiant } from './colonnes';

export class DetailConversion extends Model<
  InferAttributes<DetailConversion>,
  InferCreationAttributes<DetailConversion>
> {
  declare idOperation: string;
  declare idCryptoCible: string;
  declare montantCible: string;
  declare tauxConversion: string;
}

export function initialiserDetailConversion(sequelize: Sequelize): void {
  DetailConversion.init(
    {
      idOperation: { ...identifiant('idOperation'), primaryKey: true },
      idCryptoCible: identifiant('idCryptoCible'),
      montantCible: { type: DataTypes.DECIMAL(36, 18), allowNull: false },
      tauxConversion: { type: DataTypes.DECIMAL(36, 18), allowNull: false },
    },
    { sequelize, tableName: 'detailsConversions', timestamps: false },
  );
}
