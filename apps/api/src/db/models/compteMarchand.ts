import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire, identifiant } from './colonnes';

export class CompteMarchand extends Model<InferAttributes<CompteMarchand>, InferCreationAttributes<CompteMarchand>> {
  declare idCompteMarchand: CreationOptional<string>;
  declare idOperateurPays: string;
  declare numero: string;
  declare nomTitulaire: string;
  declare seuilAlerte: CreationOptional<string | null>;
  declare estActif: CreationOptional<boolean>;
  declare dateCreation: CreationOptional<Date>;
  declare dateModification: CreationOptional<Date>;
}

export function initialiserCompteMarchand(sequelize: Sequelize): void {
  CompteMarchand.init(
    {
      idCompteMarchand: clePrimaire('idCompteMarchand'),
      idOperateurPays: identifiant('idOperateurPays'),
      numero: { type: DataTypes.STRING(20), allowNull: false },
      nomTitulaire: { type: DataTypes.STRING(120), allowNull: false },
      seuilAlerte: DataTypes.DECIMAL(18, 2),
      estActif: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
      dateCreation: DataTypes.DATE(3),
      dateModification: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'comptesMarchands' },
  );
}
