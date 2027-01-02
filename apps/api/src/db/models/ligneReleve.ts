import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire, identifiant } from './colonnes';

export const ETATS_LIGNE_RELEVE = ['rapproche', 'ecart', 'explique'] as const;

export class LigneReleve extends Model<InferAttributes<LigneReleve>, InferCreationAttributes<LigneReleve>> {
  declare idLigneReleve: CreationOptional<string>;
  declare idReleve: string;
  declare idTransactionOperateur: CreationOptional<string | null>;
  declare montant: string;
  declare numeroPayeur: CreationOptional<string | null>;
  declare dateTransaction: Date;
  declare idOperation: CreationOptional<string | null>;
  declare etat: CreationOptional<(typeof ETATS_LIGNE_RELEVE)[number]>;
  declare commentaire: CreationOptional<string | null>;
  declare idLitige: CreationOptional<string | null>;
  declare dateCreation: CreationOptional<Date>;
}

export function initialiserLigneReleve(sequelize: Sequelize): void {
  LigneReleve.init(
    {
      idLigneReleve: clePrimaire('idLigneReleve'),
      idReleve: identifiant('idReleve'),
      idTransactionOperateur: DataTypes.STRING(60),
      montant: { type: DataTypes.DECIMAL(18, 2), allowNull: false },
      numeroPayeur: DataTypes.STRING(20),
      dateTransaction: { type: DataTypes.DATE(3), allowNull: false },
      idOperation: identifiant('idOperation'),
      etat: { type: DataTypes.ENUM(...ETATS_LIGNE_RELEVE), allowNull: false, defaultValue: 'ecart' },
      commentaire: DataTypes.STRING(255),
      idLitige: identifiant('idLitige'),
      dateCreation: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'lignesReleves', updatedAt: false },
  );
}
