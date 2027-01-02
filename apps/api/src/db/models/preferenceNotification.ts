import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire, identifiant } from './colonnes';
import { CATEGORIES_NOTIFICATION, type CategorieNotification } from './notification';

export class PreferenceNotification extends Model<
  InferAttributes<PreferenceNotification>,
  InferCreationAttributes<PreferenceNotification>
> {
  declare idPreferenceNotification: CreationOptional<string>;
  declare idUtilisateur: string;
  declare categorie: CategorieNotification;
  declare parApplication: boolean;
  declare parEmail: boolean;
  declare parSms: boolean;
  declare dateCreation: CreationOptional<Date>;
  declare dateModification: CreationOptional<Date>;
}

export function initialiserPreferenceNotification(sequelize: Sequelize): void {
  PreferenceNotification.init(
    {
      idPreferenceNotification: clePrimaire('idPreferenceNotification'),
      idUtilisateur: identifiant('idUtilisateur'),
      categorie: { type: DataTypes.ENUM(...CATEGORIES_NOTIFICATION), allowNull: false },
      parApplication: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
      parEmail: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
      parSms: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      dateCreation: DataTypes.DATE(3),
      dateModification: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'preferencesNotifications' },
  );
}
