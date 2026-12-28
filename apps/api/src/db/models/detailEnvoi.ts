import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { identifiant } from './colonnes';

export class DetailEnvoi extends Model<InferAttributes<DetailEnvoi>, InferCreationAttributes<DetailEnvoi>> {
  declare idOperation: string;
  declare idUtilisateurDestinataire: string;
  declare message: CreationOptional<string | null>;
  declare estBloquePourControle: CreationOptional<boolean>;
  declare idMembreControle: CreationOptional<string | null>;
}

export function initialiserDetailEnvoi(sequelize: Sequelize): void {
  DetailEnvoi.init(
    {
      idOperation: { ...identifiant('idOperation'), primaryKey: true },
      idUtilisateurDestinataire: identifiant('idUtilisateurDestinataire'),
      message: DataTypes.STRING(140),
      estBloquePourControle: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      idMembreControle: identifiant('idMembreControle'),
    },
    { sequelize, tableName: 'detailsEnvois', timestamps: false },
  );
}
