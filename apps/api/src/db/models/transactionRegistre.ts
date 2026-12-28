import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire, identifiant } from './colonnes';

export class TransactionRegistre extends Model<InferAttributes<TransactionRegistre>, InferCreationAttributes<TransactionRegistre>> {
  declare idTransactionRegistre: CreationOptional<string>;
  declare libelle: string;
  declare idOperation: CreationOptional<string | null>;
  declare idAjustementSolde: CreationOptional<string | null>;
  declare idRemboursement: CreationOptional<string | null>;
  declare idParrainage: CreationOptional<string | null>;
  declare dateCreation: CreationOptional<Date>;
}

export function initialiserTransactionRegistre(sequelize: Sequelize): void {
  TransactionRegistre.init(
    {
      idTransactionRegistre: clePrimaire('idTransactionRegistre'),
      libelle: { type: DataTypes.STRING(160), allowNull: false },
      idOperation: identifiant('idOperation'),
      idAjustementSolde: identifiant('idAjustementSolde'),
      idRemboursement: identifiant('idRemboursement'),
      idParrainage: identifiant('idParrainage'),
      dateCreation: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'transactionsRegistre', updatedAt: false },
  );
}
