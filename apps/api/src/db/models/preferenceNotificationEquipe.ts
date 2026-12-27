import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire, identifiant } from './colonnes';

export class PreferenceNotificationEquipe extends Model<InferAttributes<PreferenceNotificationEquipe>, InferCreationAttributes<PreferenceNotificationEquipe>> {
  declare idPreferenceEquipe: CreationOptional<string>;
  declare idMembre: string;
  declare code: string;
  declare parApplication: CreationOptional<boolean>;
  declare parEmail: CreationOptional<boolean>;
  declare parWhatsapp: CreationOptional<boolean>;
  declare dateCreation: CreationOptional<Date>;
  declare dateModification: CreationOptional<Date>;
}

export function initialiserPreferenceNotificationEquipe(sequelize: Sequelize): void {
  PreferenceNotificationEquipe.init(
    {
      idPreferenceEquipe: clePrimaire('idPreferenceEquipe'),
      idMembre: identifiant('idMembre'),
      code: { type: DataTypes.STRING(60), allowNull: false },
      parApplication: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
      parEmail: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      parWhatsapp: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      dateCreation: DataTypes.DATE(3),
      dateModification: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'preferencesNotificationsEquipe' },
  );
}
