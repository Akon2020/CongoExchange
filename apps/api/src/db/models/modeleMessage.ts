import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire, identifiant } from './colonnes';

export class ModeleMessage extends Model<InferAttributes<ModeleMessage>, InferCreationAttributes<ModeleMessage>> {
  declare idModeleMessage: CreationOptional<string>;
  declare code: string;
  declare canal: 'email' | 'sms' | 'push' | 'application';
  declare langue: CreationOptional<string>;
  declare objet: CreationOptional<string | null>;
  declare contenu: string;
  declare variables: CreationOptional<unknown>;
  declare estActif: CreationOptional<boolean>;
  declare idMembreModificateur: CreationOptional<string | null>;
  declare dateCreation: CreationOptional<Date>;
  declare dateModification: CreationOptional<Date>;
}

export function initialiserModeleMessage(sequelize: Sequelize): void {
  ModeleMessage.init(
    {
      idModeleMessage: clePrimaire('idModeleMessage'),
      code: { type: DataTypes.STRING(60), allowNull: false },
      canal: { type: DataTypes.ENUM('email', 'sms', 'push', 'application'), allowNull: false },
      langue: { type: DataTypes.CHAR(2), allowNull: false, defaultValue: 'fr' },
      objet: DataTypes.STRING(160),
      contenu: { type: DataTypes.TEXT, allowNull: false },
      variables: DataTypes.JSON,
      estActif: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
      idMembreModificateur: identifiant('idMembreModificateur'),
      dateCreation: DataTypes.DATE(3),
      dateModification: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'modelesMessages' },
  );
}
