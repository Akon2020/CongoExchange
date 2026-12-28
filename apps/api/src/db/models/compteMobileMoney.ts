import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire, identifiant } from './colonnes';

export class CompteMobileMoney extends Model<
  InferAttributes<CompteMobileMoney>,
  InferCreationAttributes<CompteMobileMoney>
> {
  declare idCompteMobileMoney: CreationOptional<string>;
  declare idUtilisateur: string;
  declare idOperateurPays: string;
  declare numero: string;
  declare nomTitulaire: string;
  declare estParDefaut: CreationOptional<boolean>;
  declare dateVerification: CreationOptional<Date | null>;
  declare dateRetrait: CreationOptional<Date | null>;
  declare dateCreation: CreationOptional<Date>;
  declare dateModification: CreationOptional<Date>;
}

export function initialiserCompteMobileMoney(sequelize: Sequelize): void {
  CompteMobileMoney.init(
    {
      idCompteMobileMoney: clePrimaire('idCompteMobileMoney'),
      idUtilisateur: identifiant('idUtilisateur'),
      idOperateurPays: identifiant('idOperateurPays'),
      numero: { type: DataTypes.STRING(20), allowNull: false },
      nomTitulaire: { type: DataTypes.STRING(120), allowNull: false },
      estParDefaut: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      dateVerification: DataTypes.DATE(3),
      dateRetrait: DataTypes.DATE(3),
      dateCreation: DataTypes.DATE(3),
      dateModification: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'comptesMobileMoney' },
  );
}
