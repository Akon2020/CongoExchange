import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire, identifiant } from './colonnes';

export class Consentement extends Model<InferAttributes<Consentement>, InferCreationAttributes<Consentement>> {
  declare idConsentement: CreationOptional<string>;
  declare idUtilisateur: CreationOptional<string | null>;
  declare identifiantVisiteur: CreationOptional<string | null>;
  declare type: 'conditionsGenerales' | 'confidentialite' | 'cookiesMesure' | 'cookiesMarketing' | 'communicationsMarketing';
  declare versionDocument: CreationOptional<string | null>;
  declare estAccepte: boolean;
  declare adresseIp: CreationOptional<string | null>;
  declare dateCreation: CreationOptional<Date>;
}

export function initialiserConsentement(sequelize: Sequelize): void {
  Consentement.init(
    {
      idConsentement: clePrimaire('idConsentement'),
      idUtilisateur: identifiant('idUtilisateur'),
      identifiantVisiteur: DataTypes.CHAR(36),
      type: { type: DataTypes.ENUM('conditionsGenerales', 'confidentialite', 'cookiesMesure', 'cookiesMarketing', 'communicationsMarketing'), allowNull: false },
      versionDocument: DataTypes.STRING(20),
      estAccepte: { type: DataTypes.BOOLEAN, allowNull: false },
      adresseIp: DataTypes.STRING(45),
      dateCreation: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'consentements', updatedAt: false },
  );
}
