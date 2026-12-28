import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire, identifiant } from './colonnes';

export class EcritureRegistre extends Model<InferAttributes<EcritureRegistre>, InferCreationAttributes<EcritureRegistre>> {
  declare idEcriture: CreationOptional<string>;
  declare idTransactionRegistre: string;
  declare idCompteRegistre: string;
  declare sens: 'debit' | 'credit';
  declare montant: string;
  declare dateCreation: CreationOptional<Date>;
}

export function initialiserEcritureRegistre(sequelize: Sequelize): void {
  EcritureRegistre.init(
    {
      idEcriture: clePrimaire('idEcriture'),
      idTransactionRegistre: identifiant('idTransactionRegistre'),
      idCompteRegistre: identifiant('idCompteRegistre'),
      sens: { type: DataTypes.ENUM('debit', 'credit'), allowNull: false },
      montant: { type: DataTypes.DECIMAL(36, 18), allowNull: false },
      dateCreation: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'ecrituresRegistre', updatedAt: false },
  );
}
