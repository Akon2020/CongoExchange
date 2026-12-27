import {
  DataTypes,
  Model,
  type CreationOptional,
  type InferAttributes,
  type InferCreationAttributes,
  type Sequelize,
} from 'sequelize';
import { clePrimaire, identifiant } from './colonnes';

export class Session extends Model<InferAttributes<Session>, InferCreationAttributes<Session>> {
  declare idSession: CreationOptional<string>;
  declare idUtilisateur: CreationOptional<string | null>;
  declare idMembre: CreationOptional<string | null>;
  declare jetonRafraichissementHash: string;
  declare jetonPrecedentHash: CreationOptional<string | null>;
  declare dateRotation: CreationOptional<Date | null>;
  declare idAppareil: CreationOptional<string | null>;
  declare nomAppareil: string;
  declare plateforme: 'web' | 'android' | 'ios' | 'backoffice';
  declare versionApplication: CreationOptional<string | null>;
  declare adresseIp: string;
  declare ville: CreationOptional<string | null>;
  declare dateDerniereActivite: Date;
  declare dateExpiration: Date;
  declare dateRevocation: CreationOptional<Date | null>;
  declare dateCreation: CreationOptional<Date>;
}

export function initialiserSession(sequelize: Sequelize): void {
  Session.init(
    {
      idSession: clePrimaire('idSession'),
      idUtilisateur: identifiant('idUtilisateur'),
      idMembre: identifiant('idMembre'),
      jetonRafraichissementHash: { type: DataTypes.CHAR(64), allowNull: false },
      jetonPrecedentHash: DataTypes.CHAR(64),
      dateRotation: DataTypes.DATE(3),
      idAppareil: identifiant('idAppareil'),
      nomAppareil: { type: DataTypes.STRING(120), allowNull: false },
      plateforme: { type: DataTypes.ENUM('web', 'android', 'ios', 'backoffice'), allowNull: false },
      versionApplication: DataTypes.STRING(20),
      adresseIp: { type: DataTypes.STRING(45), allowNull: false },
      ville: DataTypes.STRING(80),
      dateDerniereActivite: { type: DataTypes.DATE(3), allowNull: false },
      dateExpiration: { type: DataTypes.DATE(3), allowNull: false },
      dateRevocation: DataTypes.DATE(3),
      dateCreation: DataTypes.DATE(3),
    },
    { sequelize, tableName: 'sessions', updatedAt: false },
  );
}
