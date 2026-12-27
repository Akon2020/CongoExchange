import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire, identifiant } from './colonnes';

export class OperateurPays extends Model<InferAttributes<OperateurPays>, InferCreationAttributes<OperateurPays>> {
  declare idOperateurPays: CreationOptional<string>;
  declare idPays: string;
  declare idOperateur: string;
  declare montantMinimum: CreationOptional<string | null>;
  declare montantMaximum: CreationOptional<string | null>;
  declare instructionsPaiement: CreationOptional<string | null>;
  declare estActif: CreationOptional<boolean>;
  declare ordreAffichage: CreationOptional<number>;
  declare dateCreation: CreationOptional<Date>;
  declare dateModification: CreationOptional<Date>;
}

export function initialiserOperateurPays(sequelize: Sequelize): void {
  OperateurPays.init(
    {
      idOperateurPays: clePrimaire('idOperateurPays'),
      idPays: identifiant('idPays'),
      idOperateur: identifiant('idOperateur'),
      montantMinimum: DataTypes.DECIMAL(18, 2),
      montantMaximum: DataTypes.DECIMAL(18, 2),
      instructionsPaiement: DataTypes.TEXT,
      estActif: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
      ordreAffichage: { type: DataTypes.SMALLINT.UNSIGNED, allowNull: false, defaultValue: 0 },
      dateCreation: DataTypes.DATE(3),
      dateModification: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'operateursPays' },
  );
}
