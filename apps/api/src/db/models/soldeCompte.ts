import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { identifiant } from './colonnes';

export class SoldeCompte extends Model<InferAttributes<SoldeCompte>, InferCreationAttributes<SoldeCompte>> {
  declare idCompteRegistre: string;
  declare solde: CreationOptional<string>;
  declare version: CreationOptional<number>;
}

export function initialiserSoldeCompte(sequelize: Sequelize): void {
  SoldeCompte.init(
    {
      idCompteRegistre: { ...identifiant('idCompteRegistre'), primaryKey: true },
      solde: { type: DataTypes.DECIMAL(36, 18), allowNull: false, defaultValue: '0' },
      version: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
    },
    { sequelize, tableName: 'soldesComptes', timestamps: false },
  );
}
