import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire, identifiant } from './colonnes';

export const CATEGORIES_NOTIFICATION = ['operations', 'securite', 'parrainage', 'annonces'] as const;
export type CategorieNotification = (typeof CATEGORIES_NOTIFICATION)[number];

export class Notification extends Model<InferAttributes<Notification>, InferCreationAttributes<Notification>> {
  declare idNotification: CreationOptional<string>;
  declare idUtilisateur: string;
  declare categorie: CategorieNotification;
  declare code: string;
  declare titre: string;
  declare contenu: string;
  declare lien: CreationOptional<string | null>;
  declare idOperation: CreationOptional<string | null>;
  declare dateLecture: CreationOptional<Date | null>;
  declare dateCreation: CreationOptional<Date>;
}

export function initialiserNotification(sequelize: Sequelize): void {
  Notification.init(
    {
      idNotification: clePrimaire('idNotification'),
      idUtilisateur: identifiant('idUtilisateur'),
      categorie: { type: DataTypes.ENUM(...CATEGORIES_NOTIFICATION), allowNull: false },
      code: { type: DataTypes.STRING(60), allowNull: false },
      titre: { type: DataTypes.STRING(120), allowNull: false },
      contenu: { type: DataTypes.STRING(500), allowNull: false },
      lien: DataTypes.STRING(255),
      idOperation: identifiant('idOperation'),
      dateLecture: DataTypes.DATE(3),
      dateCreation: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'notifications', updatedAt: false },
  );
}
